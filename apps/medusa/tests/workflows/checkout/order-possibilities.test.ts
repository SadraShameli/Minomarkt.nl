import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { momentOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Settings } from '@minomarkt/shared/settings/groups';
import { OrderingSettings } from '@minomarkt/shared/settings/ordering';
import {
    CoolingOff,
    OrderState,
    PointsKind,
    PointsState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { describe, expect, it, vi } from 'vitest';

import { throwProblem } from '~/lib/problem';
import { CHOICES_MODULE } from '~/modules/choices/index';
import { COUPONS_MODULE } from '~/modules/coupons/index';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import { POINTS_MODULE } from '~/modules/points/index';
import {
    orderPossibilities,
    type OrderToTakeAgain,
    type PossibilityFacts,
    readRefusalToTakeAgain,
} from '~/workflows/checkout/order-possibilities';

vi.mock('~/modules/system/settings/read', () => ({
    readSettings: async (group: SettingGroup) => Settings[group].parse({}),
}));

const { requireWelcomeOffer } = vi.hoisted(() => ({
    requireWelcomeOffer: vi.fn(),
}));

vi.mock('~/workflows/payments/unpaid-order', () => ({ requireWelcomeOffer }));
vi.mock('~/workflows/place/change-state', () => ({
    readOrderRecord: async () => ({ order_id: 'order_1' }),
}));

const DAY = '2027-01-09';
const NOW = momentOf(DAY, '17:00');
const TIME = {
    startsAt: momentOf(DAY, '18:00'),
    endsAt: momentOf(DAY, '18:15'),
};

const FACTS: PossibilityFacts = {
    coolingOff: CoolingOff.None,
    openCents: 2500,
    ordering: OrderingSettings.parse({}),
    refusal: null,
    state: OrderState.WaitingForPayment,
    withdrawalAskedAt: null,
};

function possibleNow(changes: Partial<PossibilityFacts> = {}): string[] {
    return Object.entries(orderPossibilities({ ...FACTS, ...changes }))
        .filter(([, { possible }]) => possible)
        .map(([name]) => name);
}

describe('what is possible now', () => {
    const unpaid = ['pay', 'otherWay', 'change', 'cancel'];

    it.each([
        [OrderState.WaitingForPayment, unpaid],
        [OrderState.PaymentExpired, unpaid],
        [OrderState.Received, ['pay', 'again']],
        [OrderState.Preparing, ['pay', 'again']],
        [OrderState.Ready, ['pay', 'again']],
        [OrderState.PickedUp, ['again']],
        [OrderState.NotPickedUp, ['again']],
        [OrderState.CancelRequested, ['again']],
        [OrderState.Cancelled, ['again']],
    ])('with an open amount in %s', (state, possible) => {
        expect(possibleNow({ state })).toEqual(possible);
    });

    it('never pays when nothing is open', () => {
        for (const state of Object.values(OrderState)) {
            expect(possibleNow({ openCents: 0, state })).not.toContain('pay');
        }
    });

    it('still changes and cancels when paying is refused', () => {
        const refusal = { code: ProblemCode.TimeInvalid, values: {} } as const;
        const state = OrderState.PaymentExpired;
        expect(possibleNow({ refusal, state })).toEqual(['change', 'cancel']);
        const { otherWay, pay } = orderPossibilities({
            ...FACTS,
            refusal,
            state,
        });
        expect(pay).toEqual({ possible: false, reason: refusal });
        expect(otherWay).toEqual({ possible: false, reason: refusal });
    });

    it.each([
        [[WayToPay.Online], ['pay', 'change', 'cancel']],
        [[WayToPay.Cash], ['otherWay', 'change', 'cancel']],
    ])('offers only the ways that are on: %j', (waysToPay, possible) => {
        const ordering = OrderingSettings.parse({ waysToPay });
        expect(possibleNow({ ordering })).toEqual(possible);
    });
});

describe('withdrawing', () => {
    const on = {
        coolingOff: CoolingOff.Part,
        openCents: 0,
        ordering: OrderingSettings.parse({ withdrawalEnabled: true }),
        state: OrderState.PickedUp,
    };

    it.each([CoolingOff.Part, CoolingOff.All])(
        'is possible for sealed goods: %s',
        (coolingOff) => {
            expect(possibleNow({ ...on, coolingOff })).toContain('withdraw');
        },
    );

    it.each([
        ['off', { ordering: OrderingSettings.parse({}) }],
        ['only fresh food', { coolingOff: CoolingOff.None }],
        ['cancelled', { state: OrderState.Cancelled }],
        ['asked before', { withdrawalAskedAt: NOW }],
    ])('is not possible when it is %s', (_name, changes) => {
        expect(possibleNow({ ...on, ...changes })).not.toContain('withdraw');
    });
});

const ORDER: OrderToTakeAgain = {
    coupons: [],
    customerId: null,
    emailKey: null,
    lines: [],
    orderId: 'order_1',
    phoneKey: null,
    pointsDiscountCents: 0,
    time: TIME,
};

interface Shop {
    readonly counts?: { byPerson: number; inTotal: number };
    readonly entries?: readonly object[];
    readonly free?: number;
    readonly left?: number;
    readonly mayGoBelow?: boolean;
    readonly timeState?: string;
}

const readState = vi.fn();

function makeScope({
    counts = { byPerson: 0, inTotal: 0 },
    entries = [],
    free = 0,
    left = 0,
    mayGoBelow = false,
    timeState = 'free',
}: Shop): MedusaContainer {
    readState.mockResolvedValue(timeState);
    const parts: Record<string, unknown> = {
        [CHOICES_MODULE]: {
            listChoices: async () => [
                { id: 'choice_1', label: 'Sambal', variant_id: 'variant_1' },
            ],
            listDishChoices: async () => [],
        },
        [ContainerRegistrationKeys.QUERY]: {
            graph: async ({ filters }: { filters: { id: string[] } }) => ({
                data: filters.id.map((id) => ({
                    id,
                    allow_backorder: mayGoBelow,
                    inventory_items: [
                        {
                            inventory_item_id: 'item_1',
                            inventory: {
                                location_levels: [{ location_id: 'place_1' }],
                            },
                        },
                    ],
                    product: { id: 'prod_1', title: 'Kapsalon' },
                })),
            }),
        },
        [COUPONS_MODULE]: {
            countUse: async () => counts,
            listCouponRules: async () => [
                {
                    promotion_id: 'promo_1',
                    times_in_total: 10,
                    times_per_person: 1,
                },
            ],
            listCouponUses: async () => [],
        },
        [Modules.INVENTORY]: {
            listInventoryLevels: async () => [
                {
                    available_quantity: left,
                    inventory_item_id: 'item_1',
                    location_id: 'place_1',
                },
            ],
        },
        [PICKUP_MODULE]: { readState },
        [POINTS_MODULE]: {
            listPointsEntries: async () => entries,
            readBalance: async () => ({ balance: free, free, pending: 0 }),
        },
    };
    return {
        resolve: (name: string) => parts[name],
    } as unknown as MedusaContainer;
}

function refusalOf(order: Partial<OrderToTakeAgain>, shop: Shop = {}) {
    return readRefusalToTakeAgain(makeScope(shop), { ...ORDER, ...order }, NOW);
}

describe('taking an expired order again', () => {
    const chosen = { day: DAY, start: '18:00', end: '18:15' };

    it('is possible while the time is free', async () => {
        expect(await refusalOf({})).toBeNull();
        expect(readState).toHaveBeenCalledWith(
            expect.objectContaining({
                leaveOut: { orderId: 'order_1' },
                wanted: { rule: 'payable', ...TIME },
            }),
        );
    });

    it('calls a time that is over by its own code', async () => {
        const time = { startsAt: momentOf(DAY, '16:45'), endsAt: NOW };
        const over = { code: ProblemCode.TimeInvalid, values: {} };
        expect(await refusalOf({ time })).toEqual(over);
        expect(await refusalOf({ time: null })).toEqual(over);
    });

    it('asks nothing more once the time is over', async () => {
        requireWelcomeOffer.mockClear();
        await refusalOf({
            coupons: [{ code: 'TEST', promotionId: 'promo_1' }],
            time: null,
        });
        expect(requireWelcomeOffer).not.toHaveBeenCalled();
    });

    it.each([
        ['full', ProblemCode.TimeFull],
        ['not_offered', ProblemCode.TimeNotOffered],
    ])('refuses a time that is %s', async (timeState, code) => {
        expect(await refusalOf({}, { timeState })).toEqual({
            code,
            values: chosen,
        });
    });

    const points = { customerId: 'cus_1', pointsDiscountCents: 500 };

    it('counts the points that the order needs', async () => {
        expect(await refusalOf(points, { free: 100 })).toBeNull();
        expect(await refusalOf(points, { free: 99 })).toEqual({
            code: ProblemCode.PointsTooFew,
            values: { balance: 99 },
        });
    });

    it('does not ask points that the order still holds', async () => {
        const entries = [
            {
                cause: 'taken',
                kind: PointsKind.Redeemed,
                point_value: 500,
                points: -100,
                state: PointsState.Held,
            },
        ];
        expect(await refusalOf(points, { entries, free: 0 })).toBeNull();
    });

    const coupons = [{ code: 'TEST', promotionId: 'promo_1' }];

    it.each([
        [{ byPerson: 0, inTotal: 9 }, null],
        [{ byPerson: 1, inTotal: 1 }, ProblemCode.CouponUsed],
        [{ byPerson: 0, inTotal: 10 }, ProblemCode.CouponUsed],
    ])('looks at the use of a coupon: %j', async (counts, code) => {
        const refusal = await refusalOf({ coupons }, { counts });
        expect(refusal?.code ?? null).toBe(code);
    });

    it('refuses a welcome offer that another order used', async () => {
        requireWelcomeOffer.mockImplementationOnce(async () =>
            throwProblem(ProblemCode.CouponUsed, { code: 'TEST' }),
        );
        expect(await refusalOf({ coupons })).toEqual({
            code: ProblemCode.CouponUsed,
            values: { code: 'TEST' },
        });
    });

    const line = {
        choices: [],
        dishId: 'prod_1',
        pieces: 2,
        variantId: 'variant_9',
    };

    it('adds up the pieces of all lines', async () => {
        const lines = [line, { ...line, pieces: 1 }];
        expect(await refusalOf({ lines }, { left: 3 })).toBeNull();
        expect(await refusalOf({ lines }, { left: 2 })).toEqual({
            code: ProblemCode.NotEnoughStock,
            values: { item: { id: 'prod_1', name: 'Kapsalon' }, left: 2 },
        });
        expect(
            await refusalOf({ lines }, { left: 0, mayGoBelow: true }),
        ).toBeNull();
    });

    it('names a choice that ran out', async () => {
        const choices = [
            {
                choiceId: 'choice_1',
                groupId: 'group_1',
                groupTitle: 'Saus',
                label: 'Sambal',
                priceCents: 0,
            },
        ];
        const lines = [{ ...line, choices, variantId: null }];
        expect(await refusalOf({ lines }, { left: 1 })).toEqual({
            code: ProblemCode.NotEnoughStock,
            values: { item: { id: 'choice_1', name: 'Sambal' }, left: 1 },
        });
    });
});
