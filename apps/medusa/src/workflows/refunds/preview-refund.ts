import { createHash } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import type { OrderedLine, RefundAmounts } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderedChoices } from '@minomarkt/shared/shapes/choices';
import type { MessagesWay } from '@minomarkt/shared/shapes/order';
import {
    type PreviewRefundInput,
    type RefundPreview,
    type RefundTarget,
    RefundWhat,
} from '@minomarkt/shared/shapes/refund';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState, RefundWay } from '@minomarkt/shared/values/order';
import { ORDER_STEPS } from '@minomarkt/shared/values/order-steps';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import { readRecord } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { POINTS_MODULE } from '~/modules/points/index';
import { PointsCause, type PointsService } from '~/modules/points/service';
import { readSettings } from '~/modules/system/settings/read';
import { readMessagesWay } from '~/workflows/messages/messages-way';
import { readPosition, readTarget } from '~/workflows/orders/order-points';
import { readOrderPoints } from '~/workflows/orders/read-order-points';
import {
    type OrderMoney,
    readOrderMoney,
} from '~/workflows/place/read-order-money';
import type { LineRow } from '~/workflows/place/save-line-amounts';
import {
    choiceReservationId,
    readHoldsOfOrder,
} from '~/workflows/stock/choice-stock';
import { readGivenBack, readUsedPieces } from '~/workflows/stock/dish-stock';

import { readCodedLines } from './coded-lines';
import { divideRefund } from './save-refund-records';
import { equalRefundWaitsUntil } from './send-refund';

const OrdersWithContact = z.array(
    z.object({
        email: z.string().nullish(),
        shipping_address: z.object({ phone: z.string().nullish() }).nullish(),
    }),
);

interface RefundToTell {
    readonly cancelsOrder: boolean;
    readonly hasOrderPart: boolean;
    readonly isEverything: boolean;
}

type StockQuestion = RefundPreview['stockQuestions'][number];

const COOKED_STATES: ReadonlySet<OrderState> = new Set([
    OrderState.Ready,
    OrderState.PickedUp,
    OrderState.NotPickedUp,
]);

function piecesOf(
    target: RefundTarget,
    lines: readonly OrderedLine[],
): Map<string, number> {
    switch (target.what) {
        case RefundWhat.Amount: {
            return new Map();
        }
        case RefundWhat.Lines: {
            return new Map(
                target.lines.map(({ lineId, pieces }) => [lineId, pieces]),
            );
        }
        case RefundWhat.All: {
            return new Map(
                lines.map(({ lineId, pieces, refundedPieces }) => [
                    lineId,
                    pieces - refundedPieces,
                ]),
            );
        }
    }
}

async function readStockQuestions(
    scope: MedusaContainer,
    orderId: string,
    rows: readonly LineRow[],
    pieces: ReadonlyMap<string, number>,
): Promise<StockQuestion[]> {
    const lines = rows.flatMap((row) => {
        const wanted = pieces.get(row.line_item_id) ?? 0;
        return wanted > 0 ? [{ row, wanted }] : [];
    });
    if (lines.length === 0) {
        return [];
    }
    const [used, back, holds] = await Promise.all([
        readUsedPieces(scope, orderId),
        readGivenBack(scope, orderId),
        readHoldsOfOrder(scope, orderId),
    ]);
    const questions = lines.flatMap(({ row, wanted }): StockQuestion[] => {
        const lineId = row.line_item_id;
        const sumOf = (from: readonly { lineId: string; pieces: number }[]) =>
            from
                .filter((one) => one.lineId === lineId)
                .reduce((sum, one) => sum + one.pieces, 0);
        const choices = OrderedChoices.parse(row.choices ?? []);
        return [
            {
                lineId,
                choiceId: null,
                name: row.name,
                pieces: Math.min(wanted, sumOf(used) - sumOf(back)),
            },
            ...choices.flatMap(({ choiceId, label }) =>
                choiceId === null
                    ? []
                    : [
                          {
                              lineId,
                              choiceId,
                              name: label,
                              pieces: Math.min(
                                  wanted,
                                  holds.get(
                                      choiceReservationId(lineId, choiceId),
                                  )?.used ?? 0,
                              ),
                          },
                      ],
            ),
        ];
    });
    return questions.filter((question) => question.pieces > 0);
}

export async function readPointsChange(
    scope: MedusaContainer,
    orderId: string,
    orderCents: number,
    cancelsOrder: boolean,
): Promise<Pick<RefundPreview, 'pointsGivenBack' | 'pointsTakenOff'>> {
    const input = await readOrderPoints(
        scope,
        orderId,
        PointsCause.Refunded,
        cancelsOrder ? OrderState.CancelRequested : undefined,
    );
    if (input.customerId === null) {
        return { pointsGivenBack: 0, pointsTakenOff: 0 };
    }
    const position = readPosition(
        await scope
            .resolve<PointsService>(POINTS_MODULE)
            .listPointsEntries(
                { customer_id: input.customerId, order_id: orderId },
                { order: { created_at: 'ASC', id: 'ASC' } },
            ),
    );
    const target = readTarget(
        { ...input, refundedCents: input.refundedCents + orderCents },
        position,
    );
    return {
        pointsGivenBack: Math.max(
            0,
            position.spent + position.held - target.spent,
        ),
        pointsTakenOff: Math.max(
            0,
            position.earned + position.pending - target.earned - target.pending,
        ),
    };
}

export function isCancel(
    state: OrderState,
    money: Pick<OrderMoney, 'leftToRefundCents' | 'onTheWayCents'>,
    refund: Pick<RefundAmounts, 'amountCents' | 'owedDifferenceCents'>,
): boolean {
    return (
        refund.amountCents > refund.owedDifferenceCents &&
        refund.amountCents === money.leftToRefundCents &&
        money.onTheWayCents === 0 &&
        ORDER_STEPS[state].includes(OrderState.CancelRequested)
    );
}

export function messagesOfRefund(
    way: MessagesWay,
    kinds: Readonly<Partial<Record<MessageKind, boolean>>>,
    { cancelsOrder, hasOrderPart, isEverything }: RefundToTell,
): MessageKind[] {
    if (way === null) {
        return [];
    }
    const isByMail = way === MessageChannel.Email;
    const ofCancel = isByMail
        ? kinds[MessageKind.OrderCancelled]
            ? MessageKind.OrderCancelled
            : MessageKind.OrderCancelledShort
        : MessageKind.OrderCancelledSms;
    const ofRefund = isEverything
        ? MessageKind.OrderRefunded
        : MessageKind.OrderPartRefunded;
    return [
        ...(cancelsOrder ? [ofCancel] : []),
        ...(isByMail && hasOrderPart ? [ofRefund] : []),
    ].filter((kind) => kinds[kind]);
}

async function readMessages(
    scope: MedusaContainer,
    orderId: string,
    refund: RefundToTell,
): Promise<MessageKind[]> {
    const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph(
        {
            entity: 'order',
            fields: ['email', 'shipping_address.phone'],
            filters: { id: orderId },
        },
        { throwIfKeyNotFound: true },
    );
    const [order] = OrdersWithContact.parse(data);
    const [{ kinds }, way] = await Promise.all([
        readSettings(SettingGroup.Messages),
        readMessagesWay(scope, {
            email: order?.email,
            phone: order?.shipping_address?.phone,
        }),
    ]);
    return messagesOfRefund(way, kinds, refund);
}

function keyOf(preview: Omit<RefundPreview, 'key'>, facts: object): string {
    const payments = preview.payments.map(({ amountCents, method, way }) => ({
        amountCents,
        method,
        way,
    }));
    return createHash('sha256')
        .update(JSON.stringify([{ ...preview, payments }, facts]))
        .digest('hex');
}

export async function previewRefund(
    scope: MedusaContainer,
    { orderId, target }: PreviewRefundInput,
): Promise<RefundPreview> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const [record, rows, lines, money, online, refunds] = await Promise.all([
        readRecord(orders, orderId),
        orders.listOrderLineAmounts(
            { order_id: orderId },
            { order: { created_at: 'ASC', id: 'ASC' } },
        ),
        readCodedLines(scope, orderId),
        readOrderMoney(scope, orderId),
        payments.listMolliePayments({ order_id: orderId }),
        payments.listRefundRecords({ order_id: orderId }),
    ]);
    const refund = divideRefund(target, money, lines);
    if (refund.amountCents === 0) {
        return throwProblem(ProblemCode.RefundTooMuch, {
            maximumCents: money.leftToRefundCents,
        });
    }
    const orderCents = refund.amountCents - refund.owedDifferenceCents;
    const cancelsOrder = isCancel(record.state, money, refund);
    const leftAfterCents = money.leftToRefundCents - refund.amountCents;
    const now = new Date();
    const [pointsChange, stockQuestions, messages] = await Promise.all([
        readPointsChange(scope, orderId, orderCents, cancelsOrder),
        COOKED_STATES.has(record.state)
            ? readStockQuestions(scope, orderId, rows, piecesOf(target, lines))
            : [],
        readMessages(scope, orderId, {
            cancelsOrder,
            hasOrderPart: orderCents > 0,
            isEverything: leftAfterCents === 0,
        }),
    ]);
    const preview: Omit<RefundPreview, 'key'> = {
        orderId,
        target,
        amountCents: refund.amountCents,
        owedDifferenceCents: refund.owedDifferenceCents,
        paidCents: money.paidCents,
        refundedBeforeCents: lines.reduce(
            (sum, { refunded }) => sum + refunded.netCents,
            0,
        ),
        chargedBackCents: money.chargedBackCents,
        leftAfterCents,
        lines: refund.lines,
        rates: refund.rates,
        ...pointsChange,
        stockQuestions,
        payments: refund.parts.map(({ amountCents, paymentId }) => {
            const payment = online.find(({ id }) => id === paymentId);
            const waits = equalRefundWaitsUntil(
                {
                    id: '',
                    amount_cents: amountCents,
                    mollie_payment_id: payment?.id ?? null,
                },
                refunds,
                now,
            );
            return {
                way: payment ? RefundWay.Online : RefundWay.ByHand,
                method: payment?.method ?? null,
                amountCents,
                waitsUntil: waits?.toISOString() ?? null,
            };
        }),
        cancelsOrder,
        stateAfter: cancelsOrder ? OrderState.Cancelled : record.state,
        messages,
    };
    const facts = { state: record.state, onTheWay: money.onTheWayCents };
    return { key: keyOf(preview, facts), ...preview };
}
