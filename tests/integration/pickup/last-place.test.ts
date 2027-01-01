import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { readProblem } from '@minomarkt/medusa/src/lib/problem';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type {
    Booking,
    PickupService,
    TakeRequest,
} from '@minomarkt/medusa/src/modules/pickup/service';
import {
    MoveKind,
    type MoveNote,
} from '@minomarkt/medusa/src/modules/pickup/stored-move';
import { TimeRule } from '@minomarkt/medusa/src/modules/pickup/times';
import { addDays, addMinutes, dayOf, momentOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { HoursSettings } from '@minomarkt/shared/settings/hours';
import { PickupSettings } from '@minomarkt/shared/settings/pickup';
import { BookingState, PickupTimeState } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';

const rules = {
    hours: HoursSettings.parse({}),
    pickup: PickupSettings.parse({
        slotMinutes: 30,
        ordersPerSlot: 1,
        daysAhead: 30,
    }),
};

let shop: StartedShop;
let pickup: PickupService;
let withoutRedisLock: MedusaContainer;
let day = addDays(dayOf(new Date()), 1);

function holdFor(minutes: number): Date {
    return addMinutes(new Date(), minutes);
}

function request(
    cartId: string,
    changes: Partial<TakeRequest> = {},
): TakeRequest {
    return {
        ...rules,
        owner: { cartId },
        wanted: {
            rule: TimeRule.Offered,
            chosen: { day, start: '12:00', end: '12:30' },
            onlyDay: null,
        },
        holdUntil: holdFor(5),
        mayGoOver: null,
        ...changes,
    };
}

function take(
    cartId: string,
    changes: Partial<TakeRequest> = {},
): Promise<Booking> {
    return pickup.take(shop.scope, request(cartId, changes));
}

async function problemOf(work: Promise<unknown>) {
    const error = await work.then(
        () => null,
        (error: unknown) => error,
    );
    return readProblem(error)?.code;
}

function noteOf(orderId: string): MoveNote {
    return {
        channel: Channel.Dashboard,
        id: `move_${orderId}`,
        kind: MoveKind.Move,
        person: null,
    };
}

async function endHold({ id }: Booking): Promise<void> {
    await pickup.updatePickupBookings({ id, hold_until: holdFor(-1) });
}

beforeAll(async () => {
    shop = await startShop();
    pickup = shop.scope.resolve<PickupService>(PICKUP_MODULE);
    withoutRedisLock = shop.scope.createScope();
    withoutRedisLock.register(
        Modules.LOCKING,
        asValue({
            execute: (_: string, work: () => Promise<unknown>) => work(),
        }),
    );
});

afterAll(() => shop.stop());

describe.each([
    ['with', () => shop.scope, 1],
    ['without', () => withoutRedisLock, 7],
])("the last place of a time, %s Redis' lock", (_, scopeOf, daysOn) => {
    beforeAll(() => {
        day = addDays(dayOf(new Date()), daysOn);
    });

    it('goes to one of twenty carts that ask at once', async () => {
        const results = await Promise.allSettled(
            Array.from({ length: 20 }, (_, index) =>
                pickup.take(scopeOf(), request(`cart_${daysOn}_${index}`)),
            ),
        );
        const refused = results.flatMap((result) =>
            result.status === 'rejected'
                ? [readProblem(result.reason)?.code]
                : [],
        );
        expect(refused).toEqual(
            Array.from({ length: 19 }, () => ProblemCode.TimeFull),
        );
        expect(await pickup.listPickupBookings({ day })).toHaveLength(1);
    });

    it('goes to one of two orders that move to it at once', async () => {
        const target = addDays(day, 1);
        const orders = [`order_${daysOn}_one`, `order_${daysOn}_two`];
        const starts = ['13:00', '14:00'];
        for (const [index, orderId] of orders.entries()) {
            const start = starts[index] ?? '15:00';
            await pickup.take(scopeOf(), {
                ...request(orderId),
                owner: { orderId },
                wanted: {
                    rule: TimeRule.Any,
                    startsAt: momentOf(day, start),
                    endsAt: addMinutes(momentOf(day, start), 30),
                },
                holdUntil: null,
            });
        }
        const problems = await Promise.all(
            orders.map((orderId) =>
                problemOf(
                    pickup.move(scopeOf(), {
                        ...rules,
                        note: noteOf(orderId),
                        orderId,
                        wanted: {
                            rule: TimeRule.Offered,
                            chosen: {
                                day: target,
                                start: '18:00',
                                end: '18:30',
                            },
                            onlyDay: null,
                        },
                        mayGoOver: null,
                    }),
                ),
            ),
        );
        expect(problems).toContain(undefined);
        expect(problems).toContain(ProblemCode.TimeFull);
        expect(await pickup.listPickupBookings({ day: target })).toHaveLength(
            1,
        );
    });

    it('never frees a hold that is renewed on another day', async () => {
        const cartId = `cart_${daysOn}_renewed`;
        const old = await pickup.take(scopeOf(), {
            ...request(cartId),
            wanted: {
                rule: TimeRule.Any,
                startsAt: momentOf(day, '16:00'),
                endsAt: momentOf(day, '16:30'),
            },
        });
        await endHold(old);
        const target = addDays(day, 1);
        const [renewed] = await Promise.allSettled([
            pickup.take(scopeOf(), {
                ...request(cartId),
                wanted: {
                    rule: TimeRule.Offered,
                    chosen: { day: target, start: '19:00', end: '19:30' },
                    onlyDay: null,
                },
            }),
            pickup.freeEnded(scopeOf(), { cartId }),
        ]);
        expect(renewed.status).toBe('fulfilled');
        expect(
            await pickup.listPickupBookings({
                cart_id: cartId,
                day: target,
                state: BookingState.Active,
            }),
        ).toHaveLength(1);
    });
});

describe('a booking', () => {
    beforeAll(() => {
        day = addDays(dayOf(new Date()), 12);
    });

    it('is one row for a cart that asks twice', async () => {
        const first = await take('cart_twice');
        const second = await take('cart_twice');
        expect(second.id).toBe(first.id);
        await pickup.free(shop.scope, { cartId: 'cart_twice' });
    });

    it('gives its place away when the hold ended, before any job', async () => {
        const slow = await take('cart_slow');
        await endHold(slow);
        const quick = await take('cart_quick');
        expect(quick.over_limit).toBe(false);
        expect(
            await pickup.keep(shop.scope, { cartId: 'cart_slow' }),
        ).toBeNull();
        expect(
            await pickup.extend(
                shop.scope,
                { cartId: 'cart_slow' },
                holdFor(15),
            ),
        ).toBeNull();
        expect(await problemOf(take('cart_slow'))).toBe(ProblemCode.TimeFull);
        await pickup.free(shop.scope, { cartId: 'cart_quick' });
        expect((await take('cart_slow')).id).toBe(slow.id);
        await pickup.free(shop.scope, { cartId: 'cart_slow' });
    });

    it('is freed by the job only when its hold ended', async () => {
        const owner = { cartId: 'cart_job' };
        const booking = await take('cart_job');
        expect(await pickup.freeEnded(shop.scope, owner)).toBeNull();
        await endHold(booking);
        const freed = await pickup.freeEnded(shop.scope, owner);
        expect(freed?.state).toBe(BookingState.Freed);
    });

    it('stays for good once the order is received', async () => {
        await take('cart_kept');
        await pickup.giveOrder(shop.scope, 'cart_kept', 'order_kept');
        const owner = { orderId: 'order_kept' };
        const kept = await pickup.keep(shop.scope, owner);
        expect(kept?.hold_until).toBeNull();
        const extended = await pickup.extend(shop.scope, owner, holdFor(15));
        expect(extended?.hold_until).toBeNull();
        expect(await problemOf(take('cart_next'))).toBe(ProblemCode.TimeFull);
        const question = {
            ...rules,
            wanted: request('cart_next').wanted,
        };
        expect(await pickup.readState({ ...question, leaveOut: null })).toBe(
            PickupTimeState.Full,
        );
        expect(await pickup.readState({ ...question, leaveOut: owner })).toBe(
            PickupTimeState.Free,
        );
    });

    it.each([
        ['its cart', { cartId: 'cart_kept' }, PickupTimeState.Free],
        ['its order', { orderId: 'order_kept' }, PickupTimeState.Free],
        ['another cart', { cartId: 'cart_next' }, PickupTimeState.Full],
        ['nobody', null, PickupTimeState.Full],
    ])('offers the kept time for %s as it is', async (_, leaveOut, state) => {
        const [offered] = await pickup.readDays({
            ...rules,
            leaveOut,
            onlyDay: day,
        });
        expect(
            offered?.times.find(({ start }) => start === '12:00')?.state,
        ).toBe(state);
    });

    it('goes over the limit when allowed, with moments as text', async () => {
        const late = await take('cart_late', {
            wanted: {
                rule: TimeRule.Any,
                startsAt: momentOf(day, '12:00').toISOString(),
                endsAt: momentOf(day, '12:30').toISOString(),
            },
            holdUntil: null,
            mayGoOver: { person: 'staff_invented' },
        });
        expect(late).toMatchObject({
            over_limit: true,
            person: 'staff_invented',
        });
        expect(
            await pickup.readState({
                ...rules,
                wanted: request('cart_kept').wanted,
                leaveOut: { orderId: 'order_kept' },
            }),
        ).toBe(PickupTimeState.Free);
    });

    it('moves to another day and leaves its place behind', async () => {
        const nextDay = addDays(day, 1);
        const wanted = {
            rule: TimeRule.Offered,
            chosen: { day: nextDay, start: '12:00', end: '12:30' },
            onlyDay: null,
        };
        const moved = await pickup.move(shop.scope, {
            ...rules,
            note: noteOf('order_kept'),
            orderId: 'order_kept',
            wanted,
            mayGoOver: null,
        });
        expect(moved).toMatchObject({
            day: nextDay,
            hold_until: null,
            last_move: {
                ...noteOf('order_kept'),
                full: false,
                newStart: moved.starts_at.toISOString(),
            },
        });
        expect(await problemOf(take('cart_other', { wanted }))).toBe(
            ProblemCode.TimeFull,
        );
    });
});

describe('a closed day', () => {
    beforeAll(() => {
        day = addDays(dayOf(new Date()), 16);
    });

    it('is refused as soon as it is closed', async () => {
        await pickup.createPickupDays({ day, closed: true });
        expect(await problemOf(take('cart_closed'))).toBe(
            ProblemCode.DayClosed,
        );
        const days = await pickup.readDays({
            ...rules,
            onlyDay: day,
            leaveOut: null,
        });
        expect(days).toEqual([]);
    });

    it('still takes a payment that came late', async () => {
        const time = {
            startsAt: momentOf(day, '12:00'),
            endsAt: momentOf(day, '12:30'),
        };
        const late = { holdUntil: null, mayGoOver: { person: null } };
        expect(
            await problemOf(
                take('cart_late', {
                    ...late,
                    wanted: { rule: TimeRule.Payable, ...time },
                }),
            ),
        ).toBe(ProblemCode.DayClosed);
        expect(
            await take('cart_late', {
                ...late,
                wanted: { rule: TimeRule.Any, ...time },
            }),
        ).toMatchObject({ day, hold_until: null });
    });
});

describe('the moment on which a day was closed', () => {
    const closed = {
        closed: true,
        closes: null,
        opens: null,
        person: null,
        reason: 'Verzonnen',
    };
    const read = async (at: string) =>
        (await pickup.listPickupDays({ day: at }))[0]?.closed_at ?? null;

    it('stays when the closed day gets other hours, and starts anew after reopening', async () => {
        const own = addDays(dayOf(new Date()), 25);
        await pickup.saveDay(shop.scope, own, () => ({ ...closed, day: own }));
        const first = await read(own);
        expect(first).not.toBeNull();
        await pickup.saveDay(
            shop.scope,
            own,
            (stored) =>
                stored && { ...stored, closes: '18:00', opens: '14:00' },
        );
        expect(await read(own)).toEqual(first);
        await pickup.saveDay(
            shop.scope,
            own,
            (stored) => stored && { ...stored, closed: false, reason: null },
        );
        expect(await read(own)).toBeNull();
        await pickup.saveDay(
            shop.scope,
            own,
            (stored) => stored && { ...closed, day: own },
        );
        expect((await read(own))?.getTime()).toBeGreaterThan(
            first?.getTime() ?? 0,
        );
    });
});
