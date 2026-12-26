import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import { createMedusaContainer, Modules } from '@medusajs/framework/utils';
import { momentOf } from '@minomarkt/shared/dates';
import { OrderState } from '@minomarkt/shared/values/order';
import { addHours, addMinutes, subHours, subMinutes } from 'date-fns';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { ORDERS_MODULE } from '../../../src/modules/orders/index.ts';
import { PEOPLE_MODULE } from '../../../src/modules/people/index.ts';
import { PICKUP_MODULE } from '../../../src/modules/pickup/index.ts';
import { STAFF_MODULE } from '../../../src/modules/staff/index.ts';
import { SYSTEM_MODULE } from '../../../src/modules/system/index.ts';
import {
    findReminders,
    sendReminders,
} from '../../../src/workflows/order-messages/send-reminders.ts';

const calls = vi.hoisted(() => ({ order: vi.fn(), queue: vi.fn() }));

vi.mock('../../../src/workflows/orders/read/customer-order.ts', () => ({
    readCustomerOrder: calls.order,
}));
vi.mock('../../../src/workflows/messages/queue-message.ts', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        queueMessage: sdk.createStep(
            'queue-message',
            async (input: unknown) =>
                new sdk.StepResponse(await calls.queue(input)),
        ),
    };
});

const START = momentOf('2027-01-09', '17:00');
const FIRST = 'order:order_1:order_reminder:first';

let keys: string[];
let moves: object[];
let placedAt: Date;
let refusals: object[];
let scope: MedusaContainer;
let startsAt: Date;
let state: OrderState;

function moveTo(id: string, newStart: Date): void {
    moves.push({
        details: {
            full: false,
            newStart: newStart.toISOString(),
            oldStart: startsAt.toISOString(),
        },
        id,
        subject: 'order_1',
        time: new Date(),
    });
    startsAt = newStart;
}

async function turnAt(moment: Date): Promise<number> {
    vi.setSystemTime(moment);
    return sendReminders(scope);
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.resetAllMocks();
    calls.order.mockResolvedValue({ number: '1042' });
    calls.queue.mockImplementation(async ({ key }: { key: string }) => {
        keys.push(key);
        return { id: 'msg_1' };
    });
    keys = [];
    moves = [];
    placedAt = subHours(START, 24);
    refusals = [];
    startsAt = START;
    state = OrderState.Received;
    scope = createMedusaContainer();
    scope.register({
        [Modules.LOCKING]: asValue({
            acquire: async () => {},
            release: async () => true,
        }),
        [ORDERS_MODULE]: asValue({
            listOrderRecords: async ({ state: states }: { state: string[] }) =>
                states.includes(state)
                    ? [
                          {
                              email_key: 'email-key',
                              order_id: 'order_1',
                              phone_key: 'phone-key',
                              placed_at: placedAt,
                              state,
                              visible_number: 1042,
                          },
                      ]
                    : [],
        }),
        [PEOPLE_MODULE]: asValue({ listMessageRefusals: async () => refusals }),
        [PICKUP_MODULE]: asValue({
            listPickupBookings: async ({
                starts_at: { $gt, $lte },
            }: {
                starts_at: { $gt: Date; $lte?: Date };
            }) =>
                startsAt > $gt && ($lte === undefined || startsAt <= $lte)
                    ? [{ order_id: 'order_1', starts_at: startsAt }]
                    : [],
        }),
        [STAFF_MODULE]: asValue({ listActionLogs: async () => moves }),
        [SYSTEM_MODULE]: asValue({
            listMessages: async ({ key }: { key: string[] }) =>
                keys
                    .filter((one) => key.includes(one))
                    .map((one) => ({ key: one })),
        }),
    });
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the reminder', () => {
    it('goes out once, exactly 4 hours before', async () => {
        const due = subHours(START, 4);
        expect(await turnAt(subMinutes(due, 1))).toBe(0);
        expect(await turnAt(due)).toBe(1);
        expect(await turnAt(addMinutes(due, 5))).toBe(0);
        expect(keys).toEqual([FIRST]);
    });

    it.each([
        ['exactly 6 hours', 0, 1],
        ['a minute less', 1, 0],
    ])('for an order placed %s before', async (_name, late, sent) => {
        placedAt = addMinutes(subHours(START, 6), late);
        expect(await turnAt(subHours(START, 3))).toBe(sent);
    });

    it.each([
        ['spring', '2027-03-28', '05:30', '2027-03-27T23:30:00.000Z'],
        ['autumn', '2027-10-31', '05:30', '2027-10-31T00:30:00.000Z'],
    ])(
        'counts real hours in %s',
        async (_season, day, time, moment) => {
            startsAt = momentOf(day, time);
            placedAt = subHours(startsAt, 24);
            const due = new Date(moment);
            expect(await turnAt(subMinutes(due, 1))).toBe(0);
            expect(await turnAt(due)).toBe(1);
        },
    );

    it('goes out again after a move to more than 4 hours away', async () => {
        await turnAt(subHours(START, 4));
        moveTo('log_far', addHours(START, 24));
        expect(await turnAt(subHours(START, 3))).toBe(0);
        expect(await turnAt(addHours(START, 20))).toBe(1);
        expect(keys).toEqual([
            FIRST,
            'order:order_1:order_reminder:log_far',
        ]);
    });

    it('is not repeated after a move nearby or a delay', async () => {
        await turnAt(subHours(START, 3));
        moveTo('log_near', addMinutes(START, 30));
        expect(await turnAt(subHours(START, 2))).toBe(0);
        startsAt = addMinutes(startsAt, 15);
        expect(await turnAt(subHours(START, 1))).toBe(0);
    });

    it.each([OrderState.Cancelled, OrderState.PickedUp])(
        'is not there for %s',
        async (present) => {
            state = present;
            expect(await turnAt(subHours(START, 3))).toBe(0);
        },
    );

    it('is left out when the order is cancelled in between', async () => {
        const locking = {
            acquire: async () => {
                state = OrderState.Cancelled;
            },
            release: async () => true,
        };
        scope.register(Modules.LOCKING, asValue(locking));
        await turnAt(subHours(START, 3));
        expect(calls.queue).not.toHaveBeenCalled();
    });

    it.each([
        { email_key: 'email-key', phone_key: null },
        { email_key: null, phone_key: 'phone-key' },
    ])('respects a refusal: %o', async (refusal) => {
        refusals = [refusal];
        expect(await turnAt(subHours(START, 3))).toBe(0);
    });

    it('is not sent again when the old shop did', async () => {
        keys = [FIRST];
        expect(await turnAt(subHours(START, 3))).toBe(0);
    });

    it('goes once more by hand, also early, but never against the rules', async () => {
        keys = [FIRST];
        vi.setSystemTime(subHours(START, 10));
        const only = { again: 'invented', orderId: 'order_1' };
        expect(await sendReminders(scope, only)).toBe(1);
        expect(keys).toContain('order:order_1:order_reminder:again:invented');
        placedAt = subHours(START, 5);
        expect(await sendReminders(scope, only)).toBe(0);
    });

    it('can be looked at without sending', async () => {
        expect(await findReminders(scope, subHours(START, 3))).toEqual([
            { key: FIRST, number: '1042', orderId: 'order_1' },
        ]);
        expect(calls.queue).not.toHaveBeenCalled();
    });
});
