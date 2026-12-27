import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { addDays, dayOf, momentOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Settings } from '@minomarkt/shared/settings/groups';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import type { PickupForCart } from '@minomarkt/shared/shapes/checkout';
import type { OtherDay } from '@minomarkt/shared/shapes/pickup';
import { PickupDay } from '@minomarkt/shared/shapes/pickup';
import { BookingState } from '@minomarkt/shared/values/order';
import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '~/lib/problem';
import { DISH_MODULE } from '~/modules/dish/index';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { TimeSpan } from '~/modules/pickup/count';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { DaysRequest } from '~/modules/pickup/service';
import { offerDays } from '~/modules/pickup/times';
import { readPickupForCart } from '~/workflows/checkout/read-pickup-for-cart';

const { saved } = vi.hoisted(() => {
    const saved: Record<string, Record<string, unknown>> = {};
    return { saved };
});

vi.mock('~/modules/system/settings/read', () => ({
    readSettings: async (group: SettingGroup) =>
        Settings[group].parse(saved[group] ?? {}),
}));

const SATURDAY = '2027-01-09';
const SUNDAY = '2027-01-10';
const MONDAY = '2027-01-11';
const PLACES = 5;

interface Cart {
    readonly customer?: { readonly id: string; readonly has_account: boolean };
    readonly items?: readonly object[];
    readonly metadata?: object | null;
}

interface Shop {
    readonly bookings?: readonly TimeSpan[];
    readonly cart?: Cart | null;
    readonly held?: { readonly time: TimeSpan; readonly until: Date };
    readonly otherDays?: readonly OtherDay[];
    readonly preferred?: string | null;
    readonly preorders?: Readonly<Record<string, string | null>>;
}

const readDays = vi.fn();

function makeScope({
    bookings = [],
    cart = {},
    held,
    otherDays = [],
    preferred = null,
    preorders = {},
}: Shop): MedusaContainer {
    readDays.mockImplementation(
        async ({ hours, onlyDay, pickup }: DaysRequest) =>
            offerDays(
                { bookings, hours, now: new Date(), otherDays, pickup },
                onlyDay,
            ),
    );
    const own =
        held === undefined
            ? []
            : [
                  {
                      starts_at: held.time.startsAt,
                      ends_at: held.time.endsAt,
                      hold_until: held.until,
                      state: BookingState.Active,
                  },
              ];
    const parts: Record<string, unknown> = {
        [ContainerRegistrationKeys.QUERY]: {
            graph: async () => ({ data: cart === null ? [] : [cart] }),
        },
        [DISH_MODULE]: {
            listDishDetails: async ({ product_id }: { product_id: string[] }) =>
                product_id.map((id) => ({
                    product_id: id,
                    preorder_day: preorders[id] ?? null,
                })),
        },
        [PEOPLE_MODULE]: {
            listCustomerProfiles: async () => [
                { preferred_pickup_time: preferred },
            ],
        },
        [PICKUP_MODULE]: {
            listPickupBookings: async () => own,
            readDays,
        },
    };
    return {
        resolve: (name: string) => parts[name],
    } as unknown as MedusaContainer;
}

function read(
    shop: Shop = {},
    customerId: string | null = null,
): Promise<PickupForCart> {
    return readPickupForCart(makeScope(shop), { cartId: 'cart_1', customerId });
}

function timeOn(day: string, start: string, end: string): ChosenTime {
    return { day, start, end };
}

function spanOf({ day, start, end }: ChosenTime): TimeSpan {
    return { startsAt: momentOf(day, start), endsAt: momentOf(day, end) };
}

function full(time: ChosenTime): TimeSpan[] {
    return Array.from({ length: PLACES }, () => spanOf(time));
}

function dish(id: string, name: string) {
    return { product_id: id, product_title: name, title: name };
}

function stateOf({ days }: PickupForCart, wanted: ChosenTime) {
    return days
        .find(({ day }) => day === wanted.day)
        ?.times.find(({ start }) => start === wanted.start)?.state;
}

beforeEach(() => {
    vi.useFakeTimers({ now: momentOf(SATURDAY, '13:10') });
    vi.clearAllMocks();
    for (const group of Object.keys(saved)) {
        Reflect.deleteProperty(saved, group);
    }
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the days with the live settings', () => {
    it('starts at 13:45, in quarters until closing, for 7 days', async () => {
        const answer = await read();
        const [today] = answer.days;
        expect(answer.days).toHaveLength(7);
        expect(today?.day).toBe(SATURDAY);
        expect(today?.times[0]).toMatchObject({ start: '13:45', end: '14:00' });
        expect(today?.times.at(-1)).toMatchObject({
            start: '20:45',
            end: '21:00',
        });
        expect(answer.start).toEqual(timeOn(SATURDAY, '13:45', '14:00'));
        expect(answer.problem).toBeNull();
    });

    it.each([1, 3, 30])(
        'offers %i days when that is set',
        async (daysAhead) => {
            saved.pickup = { daysAhead };
            expect((await read()).days).toHaveLength(daysAhead);
        },
    );

    it('leaves the own booking of this cart out', async () => {
        await read();
        expect(readDays).toHaveBeenCalledWith(
            expect.objectContaining({ leaveOut: { cartId: 'cart_1' } }),
        );
    });

    it('never tells how many places are taken', async () => {
        const { days } = await read({
            bookings: [spanOf(timeOn(SATURDAY, '18:00', '18:15'))],
        });
        for (const day of days) {
            expect(PickupDay.parse(day)).toEqual(day);
            expect(day.times.every(({ places }) => places === null)).toBe(true);
        }
    });

    it('keeps a full time in the list', async () => {
        const time = timeOn(SATURDAY, '18:00', '18:15');
        expect(stateOf(await read({ bookings: full(time) }), time)).toBe(
            'full',
        );
    });

    it('still gives a time with one place left', async () => {
        const time = timeOn(SATURDAY, '18:00', '18:15');
        const answer = await read({ bookings: full(time).slice(1) });
        expect(stateOf(answer, time)).toBe('free');
    });

    it('follows other hours and leaves out a closed day', async () => {
        const { days } = await read({
            otherDays: [
                { day: SUNDAY, closed: true, opens: null, closes: null },
                { day: MONDAY, closed: false, opens: '16:00', closes: '18:00' },
            ],
        });
        expect(days.map(({ day }) => day)).not.toContain(SUNDAY);
        const monday = days.find(({ day }) => day === MONDAY);
        expect(monday).toMatchObject({ opens: '16:00', closes: '18:00' });
        expect(monday?.times[0]?.start).toBe('16:00');
        expect(monday?.times.at(-1)?.end).toBe('18:00');
    });

    it.each([
        ['forward', '2027-03-28', '10:00'],
        ['back', '2027-10-31', '11:00'],
    ])(
        'keeps the clock of the shop when it goes %s',
        async (_way, day, inUtc) => {
            vi.setSystemTime(momentOf(addDays(day, -1), '13:10'));
            const { days } = await read();
            expect(days).toHaveLength(7);
            const changed = days.find((one) => one.day === day);
            expect(changed?.times[0]).toMatchObject({
                start: '12:00',
                startsAt: `${day}T${inUtc}:00.000Z`,
            });
            const starts = changed?.times.map(({ startsAt }) => startsAt);
            expect(new Set(starts).size).toBe(changed?.times.length);
            expect(changed?.times).toHaveLength(36);
        },
    );
});

describe('a preorder', () => {
    const items = [dish('prod_1', 'Feestschotel'), dish('prod_2', 'Kapsalon')];

    it('offers only its own day', async () => {
        const answer = await read({
            cart: { items },
            preorders: { prod_1: MONDAY },
        });
        expect(answer.days.map(({ day }) => day)).toEqual([MONDAY]);
        expect(answer.start).toEqual(timeOn(MONDAY, '12:00', '12:15'));
    });

    it('may lie after the days that are offered', async () => {
        const later = addDays(dayOf(new Date()), 20);
        const { days } = await read({
            cart: { items },
            preorders: { prod_1: later },
        });
        expect(days.map(({ day }) => day)).toEqual([later]);
    });

    it('gives nothing with two days, and says why', async () => {
        const answer = await read({
            cart: { items },
            preorders: { prod_1: SUNDAY, prod_2: MONDAY },
        });
        expect(answer).toEqual({
            days: [],
            held: null,
            start: null,
            problem: {
                code: ProblemCode.PreorderOtherDay,
                values: {
                    day: MONDAY,
                    dish: { id: 'prod_2', name: 'Kapsalon' },
                },
            },
        });
        expect(readDays).not.toHaveBeenCalled();
    });

    it('may hold two dishes of one day', async () => {
        const { days, problem } = await read({
            cart: { items },
            preorders: { prod_1: MONDAY, prod_2: MONDAY },
        });
        expect(days).toHaveLength(1);
        expect(problem).toBeNull();
    });
});

describe('no time left', () => {
    const noTime = { code: ProblemCode.NoTimeLeft, values: {} };

    it('says so without days', async () => {
        saved.pickup = { daysAhead: 1 };
        vi.setSystemTime(momentOf(SATURDAY, '20:30'));
        expect(await read()).toMatchObject({
            days: [],
            problem: noTime,
            start: null,
        });
    });

    it('says so when every time is full, and still shows them', async () => {
        saved.pickup = { daysAhead: 1 };
        vi.setSystemTime(momentOf(SATURDAY, '20:10'));
        const time = timeOn(SATURDAY, '20:45', '21:00');
        const answer = await read({ bookings: full(time) });
        expect(answer).toMatchObject({ problem: noTime, start: null });
        expect(stateOf(answer, time)).toBe('full');
    });
});

describe('the time that is chosen beforehand', () => {
    const chosen = timeOn(SUNDAY, '17:00', '17:15');
    const cart = { metadata: { shop: { pickup: chosen } } };

    it('is the one on the cart', async () => {
        const answer = await read({ cart, preferred: '18:00' }, 'cus_1');
        expect(answer.start).toEqual(chosen);
    });

    it('is the preferred one when that of the cart is full', async () => {
        const answer = await read(
            { bookings: full(chosen), cart, preferred: '18:00' },
            'cus_1',
        );
        expect(answer.start).toEqual(timeOn(SATURDAY, '18:00', '18:15'));
    });

    it('is the preferred one on the first day that has it free', async () => {
        const today = timeOn(SATURDAY, '18:00', '18:15');
        const answer = await read(
            { bookings: full(today), preferred: '18:00' },
            'cus_1',
        );
        expect(answer.start).toEqual(timeOn(SUNDAY, '18:00', '18:15'));
    });

    it.each([null, '', '08:00', 'later'])(
        'is the first free one with the preference %j',
        async (preferred) => {
            const first = timeOn(SATURDAY, '13:45', '14:00');
            const answer = await read(
                { bookings: full(first), preferred },
                'cus_1',
            );
            expect(answer.start).toEqual(timeOn(SATURDAY, '14:00', '14:15'));
        },
    );

    it('knows no preference of a guest', async () => {
        const answer = await read({ preferred: '18:00' });
        expect(answer.start?.start).toBe('13:45');
    });
});

describe('the time that this cart holds', () => {
    const time = timeOn(SATURDAY, '18:00', '18:15');

    it('stays free for this cart, also when it is full', async () => {
        const answer = await read({
            bookings: full(time),
            cart: { metadata: { shop: { pickup: time } } },
            held: {
                time: spanOf(time),
                until: momentOf(SATURDAY, '13:20'),
            },
        });
        expect(answer.held).toEqual(time);
        expect(stateOf(answer, time)).toBe('free');
        expect(answer.start).toEqual(time);
    });

    it('is nobody’s when the hold has ended', async () => {
        const answer = await read({
            bookings: full(time),
            held: {
                time: spanOf(time),
                until: momentOf(SATURDAY, '13:05'),
            },
        });
        expect(answer.held).toBeNull();
        expect(stateOf(answer, time)).toBe('full');
    });
});

describe('who may ask', () => {
    async function problemOf(work: Promise<unknown>) {
        return work.then(
            () => null,
            (error: unknown) => readProblem(error),
        );
    }
    const notFound = { code: ProblemCode.NotFound, values: {} };
    const ofAccount = { customer: { id: 'cus_1', has_account: true } };

    it('does not know a cart that is not there', async () => {
        expect(await problemOf(read({ cart: null }))).toEqual(notFound);
    });

    it.each([null, 'cus_2'])(
        'does not know the cart of an account for %j',
        async (customerId) => {
            expect(
                await problemOf(read({ cart: ofAccount }, customerId)),
            ).toEqual(notFound);
        },
    );

    it('answers the customer of the cart', async () => {
        expect((await read({ cart: ofAccount }, 'cus_1')).days).toHaveLength(7);
    });

    it('answers a guest whose address Medusa knows', async () => {
        const cart = { customer: { id: 'cus_3', has_account: false } };
        expect((await read({ cart })).days).toHaveLength(7);
    });
});
