import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { pointsSpent } from '@minomarkt/money';
import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import type { OrderingSettings } from '@minomarkt/shared/settings/ordering';
import type { OrderedChoices } from '@minomarkt/shared/shapes/choices';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import {
    CoolingOff,
    CouponUseState,
    OrderState,
    PickupTimeState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { readProblem } from '~/lib/problem';
import { CHOICES_MODULE } from '~/modules/choices/index';
import type { ChoicesService } from '~/modules/choices/service';
import { COUPONS_MODULE } from '~/modules/coupons/index';
import type { CouponRule } from '~/modules/coupons/models/coupon-rule';
import type { CouponsService } from '~/modules/coupons/service';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService } from '~/modules/pickup/service';
import { chosenTimeOf, TimeRule } from '~/modules/pickup/times';
import { POINTS_MODULE } from '~/modules/points/index';
import type { PointsService } from '~/modules/points/service';
import { readSettings } from '~/modules/system/settings/read';
import { readPosition } from '../orders/order-points.ts';
import {
    readOrderRecord,
    requireWelcomeOffer,
} from '../payments/unpaid-order.ts';
import {
    freePiecesAt,
    readFreePieces,
    readStockItems,
} from '../stock/stock-levels.ts';

type Possibilities = OrderView['possible'];
type Possibility = Possibilities['pay'];

export interface PossibilityFacts {
    readonly coolingOff: CoolingOff;
    readonly openCents: number;
    readonly ordering: Pick<
        OrderingSettings,
        'payMethods' | 'waysToPay' | 'withdrawalEnabled'
    >;
    readonly refusal: ShopProblem | null;
    readonly state: OrderState;
    readonly withdrawalAskedAt: Date | null;
}

export interface OrderToTakeAgain {
    readonly coupons: readonly {
        readonly code: string;
        readonly promotionId: string;
    }[];
    readonly customerId: string | null;
    readonly emailKey: string | null;
    readonly lines: readonly {
        readonly choices: OrderedChoices;
        readonly dishId: string | null;
        readonly pieces: number;
        readonly variantId: string | null;
    }[];
    readonly orderId: string;
    readonly phoneKey: string | null;
    readonly pointsDiscountCents: number;
    readonly time: { readonly startsAt: Date; readonly endsAt: Date } | null;
}

interface WantedVariant {
    readonly id: string;
    readonly name: string | null;
    readonly pieces: number;
    readonly variantId: string;
}

const UNPAID: readonly OrderState[] = [
    OrderState.WaitingForPayment,
    OrderState.PaymentExpired,
];

const CANCELLED: readonly OrderState[] = [
    OrderState.CancelRequested,
    OrderState.Cancelled,
];

const YES = { possible: true } as const;

function no(reason: ShopProblem): Possibility {
    return { possible: false, reason };
}

function notNow(state: OrderState): ShopProblem {
    return {
        code: ProblemCode.NotPossibleNow,
        values: { at: null, person: null, state },
    };
}

function when(isPossible: boolean, reason: ShopProblem): Possibility {
    return isPossible ? YES : no(reason);
}

function payOnline({
    openCents,
    ordering,
    refusal,
    state,
}: PossibilityFacts): Possibility {
    const isOpen = UNPAID.includes(state) || TO_BE_PICKED_UP.includes(state);
    if (!isOpen || openCents <= 0) {
        return no(notNow(state));
    }
    if (refusal !== null) {
        return no(refusal);
    }
    return when(
        ordering.waysToPay.includes(WayToPay.Online) &&
            ordering.payMethods.length > 0,
        { code: ProblemCode.PaymentNotPossible, values: {} },
    );
}

function payInShop({
    ordering,
    refusal,
    state,
}: PossibilityFacts): Possibility {
    if (!UNPAID.includes(state)) {
        return no(notNow(state));
    }
    if (refusal !== null) {
        return no(refusal);
    }
    return when(ordering.waysToPay.includes(WayToPay.Cash), {
        code: ProblemCode.PaymentNotPossible,
        values: {},
    });
}

function withdraw({
    coolingOff,
    ordering,
    state,
    withdrawalAskedAt,
}: PossibilityFacts): Possibility {
    if (withdrawalAskedAt !== null) {
        return no({
            code: ProblemCode.AlreadyDone,
            values: {
                at: withdrawalAskedAt.toISOString(),
                person: null,
                state,
            },
        });
    }
    return when(
        ordering.withdrawalEnabled &&
            coolingOff !== CoolingOff.None &&
            !UNPAID.includes(state) &&
            !CANCELLED.includes(state),
        notNow(state),
    );
}

export function orderPossibilities(facts: PossibilityFacts): Possibilities {
    const { state } = facts;
    const isUnpaid = UNPAID.includes(state);
    return {
        pay: payOnline(facts),
        otherWay: payInShop(facts),
        change: when(isUnpaid, notNow(state)),
        cancel: when(isUnpaid, notNow(state)),
        again: when(!isUnpaid, notNow(state)),
        withdraw: withdraw(facts),
    };
}

async function refusalOfTime(
    scope: MedusaContainer,
    { orderId, time }: OrderToTakeAgain,
    now: Date,
): Promise<ShopProblem | null> {
    if (time === null || time.endsAt <= now) {
        return { code: ProblemCode.TimeInvalid, values: {} };
    }
    const [pickup, hours] = await Promise.all([
        readSettings(SettingGroup.Pickup),
        readSettings(SettingGroup.Hours),
    ]);
    const state = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .readState({
            pickup,
            hours,
            leaveOut: { orderId },
            wanted: { rule: TimeRule.Payable, ...time },
        });
    if (state === PickupTimeState.Free) {
        return null;
    }
    return {
        code:
            state === PickupTimeState.Full
                ? ProblemCode.TimeFull
                : ProblemCode.TimeNotOffered,
        values: chosenTimeOf(time),
    };
}

async function refusalOfPoints(
    scope: MedusaContainer,
    { customerId, orderId, pointsDiscountCents }: OrderToTakeAgain,
): Promise<ShopProblem | null> {
    if (customerId === null || pointsDiscountCents === 0) {
        return null;
    }
    const points = scope.resolve<PointsService>(POINTS_MODULE);
    const [entries, { free }, { pointValueHundredths }] = await Promise.all([
        points.listPointsEntries(
            { customer_id: customerId, order_id: orderId },
            { order: { created_at: 'ASC', id: 'ASC' } },
        ),
        points.readBalance(customerId),
        readSettings(SettingGroup.Points),
    ]);
    const position = readPosition(entries);
    const needed =
        pointsSpent(
            pointsDiscountCents,
            position.pointValueHundredths ?? pointValueHundredths,
        ) -
        position.spent -
        position.held;
    return needed > free
        ? { code: ProblemCode.PointsTooFew, values: { balance: free } }
        : null;
}

function isUsedUp(
    rule: InferTypeOf<typeof CouponRule>,
    { byPerson, inTotal }: { byPerson: number; inTotal: number },
): boolean {
    const isReached = (limit: number | null, count: number): boolean =>
        limit !== null && count >= limit;
    return (
        isReached(rule.times_per_person, byPerson) ||
        isReached(rule.times_in_total, inTotal)
    );
}

async function refusalOfCoupons(
    scope: MedusaContainer,
    order: OrderToTakeAgain,
): Promise<ShopProblem | null> {
    if (order.coupons.length === 0) {
        return null;
    }
    const service = scope.resolve<CouponsService>(COUPONS_MODULE);
    const promotionIds = order.coupons.map(({ promotionId }) => promotionId);
    const [rules, held] = await Promise.all([
        service.listCouponRules({ promotion_id: promotionIds }),
        service.listCouponUses({
            order_id: order.orderId,
            state: { $ne: CouponUseState.GivenBack },
        }),
    ]);
    const kept = new Set(held.map((use) => use.promotion_id));
    for (const { code, promotionId } of order.coupons) {
        if (kept.has(promotionId)) {
            continue;
        }
        const rule = rules.find((one) => one.promotion_id === promotionId);
        if (rule === undefined) {
            return { code: ProblemCode.CouponUnknown, values: { code } };
        }
        const counts = await service.countUse(promotionId, {
            customerId: order.customerId,
            emailKey: order.emailKey ?? undefined,
            phoneKey: order.phoneKey ?? undefined,
        });
        if (isUsedUp(rule, counts)) {
            return { code: ProblemCode.CouponUsed, values: { code } };
        }
    }
    return null;
}

export async function refusalOfWelcome(
    scope: MedusaContainer,
    { coupons, orderId }: Pick<OrderToTakeAgain, 'coupons' | 'orderId'>,
): Promise<ShopProblem | null> {
    if (coupons.length === 0) {
        return null;
    }
    const record = await readOrderRecord(scope, orderId);
    try {
        await requireWelcomeOffer(scope, record);
        return null;
    } catch (error) {
        const problem = readProblem(error);
        if (problem === null) {
            throw error;
        }
        return problem;
    }
}

async function readWantedChoices(
    scope: MedusaContainer,
    { lines }: OrderToTakeAgain,
): Promise<WantedVariant[]> {
    const chosen = lines.flatMap(({ choices, dishId, pieces }) =>
        choices.flatMap(({ choiceId }) =>
            choiceId === null ? [] : [{ choiceId, dishId, pieces }],
        ),
    );
    if (chosen.length === 0) {
        return [];
    }
    const service = scope.resolve<ChoicesService>(CHOICES_MODULE);
    const choiceIds = [...new Set(chosen.map(({ choiceId }) => choiceId))];
    const [choices, ownOfDishes] = await Promise.all([
        service.listChoices({ id: choiceIds }),
        service.listDishChoices({ choice_id: choiceIds }),
    ]);
    return chosen.flatMap(({ choiceId, dishId, pieces }) => {
        const choice = choices.find(({ id }) => id === choiceId);
        const own = ownOfDishes.find(
            ({ choice_id, product_id }) =>
                choice_id === choiceId && product_id === dishId,
        );
        return choice === undefined
            ? []
            : [
                  {
                      id: choiceId,
                      name: own?.label ?? choice.label,
                      pieces,
                      variantId: own?.variant_id ?? choice.variant_id,
                  },
              ];
    });
}

async function refusalOfStock(
    scope: MedusaContainer,
    order: OrderToTakeAgain,
): Promise<ShopProblem | null> {
    const wanted: WantedVariant[] = [
        ...order.lines.flatMap(({ dishId, pieces, variantId }) =>
            dishId === null || variantId === null
                ? []
                : [{ id: dishId, name: null, pieces, variantId }],
        ),
        ...(await readWantedChoices(scope, order)),
    ];
    const items = await readStockItems(
        scope,
        wanted.map(({ variantId }) => variantId),
    );
    const free = await readFreePieces(scope, [...items.values()]);
    for (const [variantId, item] of items) {
        const ofVariant = wanted.filter((one) => one.variantId === variantId);
        const needed = ofVariant.reduce((sum, { pieces }) => sum + pieces, 0);
        const left = Math.max(0, freePiecesAt(free, item));
        if (!item.allowBackorder && needed > left) {
            const [first] = ofVariant;
            return {
                code: ProblemCode.NotEnoughStock,
                values: {
                    item: {
                        id: first?.id ?? item.id,
                        name: first?.name ?? item.name,
                    },
                    left,
                },
            };
        }
    }
    return null;
}

export async function readRefusalToTakeAgain(
    scope: MedusaContainer,
    order: OrderToTakeAgain,
    now: Date,
): Promise<ShopProblem | null> {
    const tooLate = await refusalOfTime(scope, order, now);
    if (tooLate !== null) {
        return tooLate;
    }
    const refusals = await Promise.all([
        refusalOfWelcome(scope, order),
        refusalOfCoupons(scope, order),
        refusalOfPoints(scope, order),
        refusalOfStock(scope, order),
    ]);
    return refusals.find((refusal) => refusal !== null) ?? null;
}
