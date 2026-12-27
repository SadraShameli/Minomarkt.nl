import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ApplicationMethodType,
    ContainerRegistrationKeys,
} from '@medusajs/framework/utils';
import { roundToCents } from '@minomarkt/money';
import type { ReportBlock, ReportValue } from '@minomarkt/shared/shapes/report';
import { z } from 'zod';

import type { Period } from '../period.ts';
import { cents, count, dayOfMoment, text } from '../view.ts';
import {
    type CouponOfOrder,
    type Promotion,
    readCouponsOfOrders,
} from './coupon-codes.ts';
import {
    comparisonBlocks,
    courseBlock,
    type DatedStep,
    readDatedOrders,
    readWithCompared,
    soldIn,
    sortedTable,
    type StandardQuestion,
} from './question.ts';

const AMOUNT_COLUMNS = ['Bestellingen', 'Korting'];
const REMOVED = 'Verwijderde code';

const DiscountKind = z.enum(ApplicationMethodType);

const OrderWithDiscounts = z.object({
    id: z.string(),
    items: z
        .array(
            z.object({
                adjustments: z
                    .array(
                        z.object({
                            amount: z.coerce.number(),
                            code: z.string().nullish(),
                        }),
                    )
                    .nullish(),
            }),
        )
        .nullish(),
});

interface UsedCoupon extends CouponOfOrder, DatedStep {
    readonly discountCents: number;
}

async function readDiscounts(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<(orderId: string, code: string) => number> {
    if (orderIds.length === 0) {
        return () => 0;
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order',
            fields: ['id', 'items.*', 'items.adjustments.*'],
            filters: { id: [...orderIds] },
        });
    const orders = new Map(
        z
            .array(OrderWithDiscounts)
            .parse(data)
            .map(({ id, items }) => [
                id,
                (items ?? []).flatMap(({ adjustments }) => adjustments ?? []),
            ]),
    );
    return (orderId, code) =>
        (orders.get(orderId) ?? [])
            .filter((adjustment) => adjustment.code === code)
            .reduce((total, { amount }) => total + roundToCents(amount), 0);
}

async function readUsedCoupons(
    scope: MedusaContainer,
    { date }: StandardQuestion,
    period: Period,
): Promise<UsedCoupon[]> {
    const orders = new Map(
        soldIn(await readDatedOrders(scope, date, period), period).map(
            (order) => [order.record.order_id, order],
        ),
    );
    const coupons = await readCouponsOfOrders(scope, [...orders.keys()]);
    const perOrder = Map.groupBy(coupons, ({ orderId }) => orderId);
    const together = [...perOrder]
        .filter(([, own]) => own.length > 1)
        .map(([orderId]) => orderId);
    const discountOf = await readDiscounts(scope, together);
    return coupons.flatMap((coupon) => {
        const order = orders.get(coupon.orderId);
        if (order === undefined) {
            return [];
        }
        const isAlone = perOrder.get(coupon.orderId)?.length === 1;
        const wholeCents = order.money.lines.reduce(
            (total, { coupon_cents }) => total + coupon_cents,
            0,
        );
        return [
            {
                ...coupon,
                at: order.at,
                day: order.day ?? period.from,
                discountCents: isAlone
                    ? wholeCents
                    : discountOf(coupon.orderId, coupon.promotion?.code ?? ''),
            },
        ];
    });
}

function kindOf(promotion: Promotion | null): string | null {
    const method = promotion?.application_method;
    const kind = DiscountKind.safeParse(method?.type).data;
    if (!method || kind === undefined) {
        return null;
    }
    switch (kind) {
        case ApplicationMethodType.PERCENTAGE: {
            return `${method.value}% korting`;
        }
        case ApplicationMethodType.FIXED: {
            return 'Vast bedrag';
        }
    }
}

function amountsOf(coupons: readonly UsedCoupon[]): ReportValue[] {
    return [
        count(new Set(coupons.map(({ orderId }) => orderId)).size),
        cents(
            coupons.reduce(
                (total, { discountCents }) => total + discountCents,
                0,
            ),
        ),
    ];
}

export async function couponsReport(
    scope: MedusaContainer,
    question: StandardQuestion,
    period: Period,
): Promise<ReportBlock[]> {
    const [coupons, earlier] = await readWithCompared(
        question.compare,
        period,
        (asked) => readUsedCoupons(scope, question, asked),
    );
    const perCode = Map.groupBy(coupons, ({ promotionId }) => promotionId);
    const totals = amountsOf(coupons);
    const byDiscount = { column: 2, descending: true };
    return [
        sortedTable(
            'Kortingscodes',
            ['Code', ...AMOUNT_COLUMNS, 'Gemaakt op', 'Laatste dag', 'Soort'],
            [...perCode.values()].map((own) => {
                const promotion = own[0]?.promotion ?? null;
                const kind = kindOf(promotion);
                return [
                    text(promotion?.code ?? REMOVED),
                    ...amountsOf(own),
                    dayOfMoment(promotion?.created_at ?? null),
                    dayOfMoment(promotion?.campaign?.ends_at ?? null),
                    kind === null ? null : text(kind),
                ];
            }),
            question.sort ?? byDiscount,
            [...totals, null, null, null],
        ),
        ...comparisonBlocks(
            question.compare,
            AMOUNT_COLUMNS,
            totals,
            earlier && amountsOf(earlier),
        ),
        courseBlock(
            period,
            coupons.map(({ at, day, discountCents }) => ({
                at,
                day,
                value: discountCents,
            })),
            cents,
        ),
    ];
}
