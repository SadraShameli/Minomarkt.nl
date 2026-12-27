import { createHash } from 'node:crypto';
import { z } from 'zod';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import type { OrderedLine, RefundAmounts } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderedChoices } from '@minomarkt/shared/shapes/choices';
import {
    type PreviewRefundInput,
    type RefundPreview,
    type RefundTarget,
    RefundWhat,
} from '@minomarkt/shared/shapes/refund';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState, RefundWay } from '@minomarkt/shared/values/order';
import { ORDER_STEPS } from '@minomarkt/shared/values/order-steps';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '~/lib/problem';
import { readRecord } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { POINTS_MODULE } from '~/modules/points/index';
import { PointsCause, type PointsService } from '~/modules/points/service';
import { readSettings } from '~/modules/system/settings/read';

import { readPosition, readTarget } from '../orders/order-points.ts';
import { readOrderPoints } from '../orders/read-order-points.ts';
import { type OrderMoney, readOrderMoney } from '../place/read-order-money.ts';
import type { LineRow } from '../place/save-line-amounts.ts';
import {
    choiceReservationId,
    readHoldsOfOrder,
} from '../stock/choice-stock.ts';
import { readGivenBack, readUsedPieces } from '../stock/dish-stock.ts';
import { readCodedLines } from './coded-lines.ts';
import { divideRefund } from './save-refund-records.ts';
import { equalRefundWaitsUntil } from './send-refund.ts';

const OrdersWithEmail = z.array(z.object({ email: z.string().nullish() }));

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
        readGivenBack(
            scope,
            lines.map(({ row }) => row.line_item_id),
        ),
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

async function readMessages(
    scope: MedusaContainer,
    orderId: string,
    cancelsOrder: boolean,
    isEverything: boolean,
    hasOrderPart: boolean,
): Promise<MessageKind[]> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph(
            { entity: 'order', fields: ['email'], filters: { id: orderId } },
            { throwIfKeyNotFound: true },
        );
    const { kinds } = await readSettings(SettingGroup.Messages);
    const [order] = OrdersWithEmail.parse(data);
    const hasEmail = Boolean(order?.email);
    const wanted: MessageKind[] = [];
    if (cancelsOrder) {
        wanted.push(
            hasEmail
                ? MessageKind.OrderCancelled
                : MessageKind.OrderCancelledSms,
        );
    }
    if (hasEmail && hasOrderPart) {
        wanted.push(
            isEverything
                ? MessageKind.OrderRefunded
                : MessageKind.OrderPartRefunded,
        );
    }
    return wanted.filter((kind) => kinds[kind]);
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
        ...(await readPointsChange(scope, orderId, orderCents, cancelsOrder)),
        stockQuestions: COOKED_STATES.has(record.state)
            ? await readStockQuestions(
                  scope,
                  orderId,
                  rows,
                  piecesOf(target, lines),
              )
            : [],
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
        messages: await readMessages(
            scope,
            orderId,
            cancelsOrder,
            leftAfterCents === 0,
            orderCents > 0,
        ),
    };
    const facts = { state: record.state, onTheWay: money.onTheWayCents };
    return { key: keyOf(preview, facts), ...preview };
}
