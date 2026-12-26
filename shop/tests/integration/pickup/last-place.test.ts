import {
    addDays,
    addMinutes,
    dayOf,
    momentOf,
} from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { HoursSettings } from '@minomarkt/shared/settings/hours';
import { PickupSettings } from '@minomarkt/shared/settings/pickup';
import {
    BookingState,
    PickupTimeState,
} from '@minomarkt/shared/values/order';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { readProblem } from '../../../apps/medusa/src/lib/problem.ts';
import {
    PICKUP_MODULE,
} from '../../../apps/medusa/src/modules/pickup/index.ts';
import type {
    Booking,
    PickupService,
    TakeRequest,
} from '../../../apps/medusa/src/modules/pickup/service.ts';
import { TimeRule } from '../../../apps/medusa/src/modules/pickup/times.ts';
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
        (reason: unknown) => reason,
    );
    return readProblem(error)?.code;
}

async function endHold({ id }: Booking): Promise<void> {
    await pickup.updatePickupBookings({ id, hold_until: holdFor(-1) });
}

beforeAll(async () => {
    shop = await startShop();
    pickup = shop.scope.resolve<PickupService>(PICKUP_MODULE);
});

afterAll(() => shop.stop());

describe('the last place of a time', () => {
    beforeAll(() => {
        day = addDays(dayOf(new Date()), 1);
    });

    it('goes to one of twenty carts that ask at once', async () => {
        const carts = Array.from({ length: 20 }, (_, index) => `cart_${index}`);
        const results = await Promise.allSettled(
            carts.map((cartId) => take(cartId)),
        );
        const refused = results.flatMap((result) =>
            result.status === 'rejected'
                ? [readProblem(result.reason)?.code]
                : [],
        );
        expect(refused).toEqual(Array(19).fill(ProblemCode.TimeFull));
        expect(await pickup.listPickupBookings({ day })).toHaveLength(1);
    });
});

describe('a booking', () => {
    beforeAll(() => {
        day = addDays(dayOf(new Date()), 2);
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
            orderId: 'order_kept',
            wanted,
            mayGoOver: null,
        });
        expect(moved).toMatchObject({ day: nextDay, hold_until: null });
        expect(await problemOf(take('cart_other', { wanted }))).toBe(
            ProblemCode.TimeFull,
        );
    });
});

describe('a closed day', () => {
    beforeAll(() => {
        day = addDays(dayOf(new Date()), 6);
    });

    it('is refused as soon as it is closed', async () => {
        await pickup.createPickupDays({ day, closed: true });
        expect(await problemOf(take('cart_closed'))).toBe(
            ProblemCode.TimeNotOffered,
        );
        const days = await pickup.readDays({
            ...rules,
            onlyDay: day,
            leaveOut: null,
        });
        expect(days).toEqual([]);
    });
});
