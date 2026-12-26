import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { roundToCents } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Cents, Moment } from '@minomarkt/shared/shapes/basics';
import { CouponUseState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '../../../lib/problem.ts';
import { COUPONS_MODULE } from '../../../modules/coupons/index.ts';
import type { CouponUse } from '../../../modules/coupons/models/coupon-use.ts';
import type { CouponsService } from '../../../modules/coupons/service.ts';
import { ORDERS_MODULE } from '../../../modules/orders/index.ts';
import type { OrdersService } from '../../../modules/orders/service.ts';
import { readSettings } from '../../../modules/system/settings/read.ts';
import { readCouponNames } from '../check-coupon-change.ts';
import type { CouponInput } from '../coupon-input.ts';
import { conditionLines, discountText } from '../coupon-lines.ts';
import {
    type CouponRow,
    findCouponRow,
    readCouponRows,
    wasCouponUsed,
} from './coupon-rows.ts';

export const COUPONS_PER_PAGE = 20;
export const COUPON_USES_PER_PAGE = 20;

export const CouponState = {
    Active: 'active',
    Planned: 'planned',
    Expired: 'expired',
    LimitReached: 'limit_reached',
    Off: 'off',
} as const;

export type CouponState = (typeof CouponState)[keyof typeof CouponState];

export const CouponQuestion = z.object({
    page: z.coerce.number().int().positive().default(1),
    state: z.enum(CouponState).nullable().default(null),
    words: z.string().trim().max(32).default(''),
});

export type CouponQuestion = z.infer<typeof CouponQuestion>;

type Use = InferTypeOf<typeof CouponUse>;

export interface CouponForStaff {
    readonly conditions: readonly string[];
    readonly coupon: CouponInput;
    readonly discount: string;
    readonly id: string;
    readonly isWelcomeNow: boolean;
    readonly madeAt: Moment;
    readonly state: CouponState;
    readonly used: number;
}

export interface FoundCoupons {
    readonly coupons: readonly CouponForStaff[];
    readonly total: number;
}

export interface CouponUseForStaff {
    readonly at: Moment;
    readonly discountCents: Cents;
    readonly id: string;
    readonly order: { readonly id: string; readonly number: string } | null;
    readonly state: CouponUseState;
}

export interface OpenedCoupon extends CouponForStaff {
    readonly isUsed: boolean;
    readonly uses: readonly CouponUseForStaff[];
    readonly usesTotal: number;
}

const OrdersWithDiscounts = z.array(
    z.object({
        id: z.string(),
        items: z
            .array(
                z
                    .object({
                        adjustments: z
                            .array(
                                z.object({
                                    amount: z.coerce.number(),
                                    code: z.string().nullish(),
                                }),
                            )
                            .nullish(),
                    })
                    .nullish(),
            )
            .nullish(),
    }),
);

export function couponState(
    {
        conditions,
        endsAt,
        isOn,
        startsAt,
    }: Pick<CouponRow, 'conditions' | 'endsAt' | 'isOn' | 'startsAt'>,
    used: number,
    now: Date,
): CouponState {
    if (!isOn) {
        return CouponState.Off;
    }
    if (endsAt !== null && endsAt <= now) {
        return CouponState.Expired;
    }
    if (conditions.timesInTotal !== null && used >= conditions.timesInTotal) {
        return CouponState.LimitReached;
    }
    return startsAt !== null && startsAt > now
        ? CouponState.Planned
        : CouponState.Active;
}

function couponsOf(scope: MedusaContainer): CouponsService {
    return scope.resolve<CouponsService>(COUPONS_MODULE);
}

function inputOf({
    code,
    conditions,
    discount,
    endsOn,
    isWelcome,
    note,
    startsOn,
}: CouponRow): CouponInput {
    return {
        code,
        conditions,
        discount,
        endsOn,
        isWelcome,
        note,
        startsOn,
    };
}

async function showCoupons(
    scope: MedusaContainer,
    rows: readonly CouponRow[],
    counts: ReadonlyMap<string, number>,
): Promise<CouponForStaff[]> {
    const { enabled, promotionId } = await readSettings(SettingGroup.Welcome);
    const now = new Date();
    return Promise.all(
        rows.map(async (row) => {
            const used = counts.get(row.promotionId) ?? 0;
            const coupon = inputOf(row);
            return {
                conditions: conditionLines(
                    coupon,
                    await readCouponNames(scope, coupon),
                ),
                coupon,
                discount: discountText(row.discount),
                id: row.promotionId,
                isWelcomeNow: enabled && promotionId === row.promotionId,
                madeAt: row.madeAt.toISOString(),
                state: couponState(row, used, now),
                used,
            };
        }),
    );
}

async function countUses(
    scope: MedusaContainer,
    promotionIds: readonly string[],
): Promise<ReadonlyMap<string, number>> {
    if (promotionIds.length === 0) {
        return new Map();
    }
    const uses = await couponsOf(scope).listCouponUses(
        {
            promotion_id: [...promotionIds],
            state: { $ne: CouponUseState.GivenBack },
        },
        { select: ['id', 'promotion_id'] },
    );
    const counts = new Map<string, number>();
    for (const { promotion_id: id } of uses) {
        counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return counts;
}

export async function readCoupons(
    scope: MedusaContainer,
    { page, state, words }: CouponQuestion = CouponQuestion.parse({}),
): Promise<FoundCoupons> {
    const wanted = words.toUpperCase();
    const rows = (await readCouponRows(scope)).filter(({ code }) =>
        code.toUpperCase().includes(wanted),
    );
    const counts = await countUses(
        scope,
        rows.map(({ promotionId }) => promotionId),
    );
    const now = new Date();
    const found = rows.filter(
        (row) =>
            state === null ||
            couponState(row, counts.get(row.promotionId) ?? 0, now) === state,
    );
    return {
        coupons: await showCoupons(
            scope,
            found.slice(
                (page - 1) * COUPONS_PER_PAGE,
                page * COUPONS_PER_PAGE,
            ),
            counts,
        ),
        total: found.length,
    };
}

async function readDiscounts(
    scope: MedusaContainer,
    orderIds: readonly string[],
    code: string,
): Promise<ReadonlyMap<string, Cents>> {
    if (orderIds.length === 0) {
        return new Map();
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order',
            fields: ['id', 'items.*', 'items.adjustments.*'],
            filters: { id: [...orderIds] },
        });
    return new Map(
        OrdersWithDiscounts.parse(data).map(({ id, items }) => [
            id,
            (items ?? [])
                .flatMap((item) => item?.adjustments ?? [])
                .filter(
                    (row) => row.code?.toUpperCase() === code.toUpperCase(),
                )
                .reduce((sum, { amount }) => sum + roundToCents(amount), 0),
        ]),
    );
}

async function showUses(
    scope: MedusaContainer,
    uses: readonly Use[],
    code: string,
): Promise<CouponUseForStaff[]> {
    const orderIds = [...new Set(uses.flatMap((use) => use.order_id ?? []))];
    const [records, discounts] = await Promise.all([
        orderIds.length === 0
            ? []
            : scope
                  .resolve<OrdersService>(ORDERS_MODULE)
                  .listOrderRecords(
                      { order_id: orderIds },
                      { select: ['id', 'order_id', 'visible_number'] },
                  ),
        readDiscounts(scope, orderIds, code),
    ]);
    const numbers = new Map(
        records.map((record) => [
            record.order_id,
            String(record.visible_number),
        ]),
    );
    return uses.map((use) => {
        const orderId = use.order_id;
        const number = orderId === null ? undefined : numbers.get(orderId);
        return {
            at: use.created_at.toISOString(),
            discountCents:
                orderId === null ? 0 : (discounts.get(orderId) ?? 0),
            id: use.id,
            order:
                orderId === null || number === undefined
                    ? null
                    : { id: orderId, number },
            state: use.state,
        };
    });
}

export async function readCoupon(
    scope: MedusaContainer,
    promotionId: string,
    page = 1,
): Promise<OpenedCoupon> {
    const row = await findCouponRow(scope, promotionId);
    if (row === null) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const [counts, [uses, usesTotal], isUsed] = await Promise.all([
        countUses(scope, [promotionId]),
        couponsOf(scope).listAndCountCouponUses(
            { promotion_id: promotionId },
            {
                order: { created_at: 'DESC', id: 'DESC' },
                skip: (page - 1) * COUPON_USES_PER_PAGE,
                take: COUPON_USES_PER_PAGE,
            },
        ),
        wasCouponUsed(scope, promotionId),
    ]);
    const [shown] = await showCoupons(scope, [row], counts);
    if (!shown) {
        throw new Error(`Coupon ${promotionId} was not shown.`);
    }
    return {
        ...shown,
        isUsed,
        uses: await showUses(scope, uses, row.code),
        usesTotal,
    };
}
