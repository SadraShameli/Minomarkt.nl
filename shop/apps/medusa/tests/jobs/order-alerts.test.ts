import type { MedusaContainer } from '@medusajs/framework/types';
import { momentOf } from '@minomarkt/shared/dates';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { addMinutes, subMinutes } from 'date-fns';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { watchOrders } from '../../src/jobs/order-alerts.ts';
import { ORDERS_MODULE } from '../../src/modules/orders/index.ts';
import { PICKUP_MODULE } from '../../src/modules/pickup/index.ts';
import { STAFF_MODULE } from '../../src/modules/staff/index.ts';
import { SYSTEM_MODULE } from '../../src/modules/system/index.ts';
import type { AlertInput } from '../../src/workflows/messages/raise-alert.ts';

const calls = vi.hoisted(() => ({
    collect: vi.fn<() => number>(),
    handleSaved: vi.fn(),
    raise: vi.fn<(options: { input: AlertInput }) => Promise<void>>(),
    readLeftOpen: vi.fn(),
    repair: vi.fn(),
}));

vi.mock('../../src/lib/jobs/run-job.ts', () => ({
    defineJob: (job: object) => Object.assign(async () => {}, { config: job }),
}));
vi.mock('../../src/telegram/updates.ts', () => ({
    handleSaved: calls.handleSaved,
    readLeftOpen: calls.readLeftOpen,
}));
vi.mock('../../src/workflows/staff-orders/read/order-money.ts', () => ({
    moneyForStaff: () => ({ toCollectCents: calls.collect() }),
    readMoneyRows: async () => () => ({}),
}));
vi.mock('../../src/workflows/telegram/repair-cards.ts', () => ({
    repairCards: () => ({ run: calls.repair }),
}));
vi.mock(
    '../../src/workflows/messages/raise-alert.ts',
    async (original) => ({
        ...(await original<object>()),
        raiseAlertAlone: () => ({ run: calls.raise }),
    }),
);

type Range = Readonly<Record<'$gt' | '$gte' | '$lt' | '$lte', Date>>;

const SLOT_MINUTES = 15;

let booking: { ends_at: Date; order_id: string; starts_at: Date };
let keys: string[];
let moves: object[];
let state: OrderState;

function within(moment: Date, range?: Partial<Range>): boolean {
    return (
        range === undefined ||
        ((range.$gt === undefined || moment > range.$gt) &&
            (range.$gte === undefined || moment >= range.$gte) &&
            (range.$lt === undefined || moment < range.$lt) &&
            (range.$lte === undefined || moment <= range.$lte))
    );
}

const PARTS: Readonly<Record<string, unknown>> = {
    [ORDERS_MODULE]: {
        listOrderRecords: async ({ state: states }: { state: string[] }) =>
            states.includes(state)
                ? [{ order_id: 'order_1', state, visible_number: 1042 }]
                : [],
    },
    [PICKUP_MODULE]: {
        listPickupBookings: async (filters: {
            ends_at?: Partial<Range>;
            starts_at?: Partial<Range>;
        }) =>
            within(booking.starts_at, filters.starts_at) &&
            within(booking.ends_at, filters.ends_at)
                ? [booking]
                : [],
    },
    [STAFF_MODULE]: { listActionLogs: async () => moves },
    [SYSTEM_MODULE]: {
        listMessages: async ({ key }: { key: string[] }) =>
            keys.filter((one) => key.includes(one)).map((one) => ({ key: one })),
    },
};

const scope = {
    resolve: (name: string) => PARTS[name],
} as unknown as MedusaContainer;

function bookAt(startsAt: Date): void {
    booking = {
        ends_at: addMinutes(startsAt, SLOT_MINUTES),
        order_id: 'order_1',
        starts_at: startsAt,
    };
}

function moveTo(id: string, startsAt: Date): void {
    moves.push({
        details: {
            full: false,
            newStart: startsAt.toISOString(),
            oldStart: booking.starts_at.toISOString(),
        },
        id,
        subject: 'order_1',
        time: new Date(),
    });
    bookAt(startsAt);
}

async function turnAt(moment: Date): Promise<AlertInput[]> {
    vi.setSystemTime(moment);
    calls.raise.mockClear();
    await watchOrders(scope);
    return calls.raise.mock.calls.map(([{ input }]) => input);
}

const START = momentOf('2027-01-09', '17:00');

beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    calls.raise.mockImplementation(async ({ input: { kind, subject } }) => {
        const parts = ['alert', kind, subject.id, subject.event];
        const key = parts.filter((part) => part !== undefined).join(':');
        keys.push(`${key}:dashboard`);
    });
    calls.collect.mockReturnValue(0);
    calls.readLeftOpen.mockResolvedValue([]);
    calls.repair.mockResolvedValue({ result: { failed: 0, orders: 0 } });
    keys = [];
    moves = [];
    state = OrderState.Received;
    bookAt(START);
});

afterEach(() => {
    vi.useRealTimers();
});

describe('an order that has to be made', () => {
    it('is told once, 60 minutes before the pickup', async () => {
        expect(await turnAt(subMinutes(START, 61))).toEqual([]);
        expect(await turnAt(subMinutes(START, 60))).toMatchObject([
            {
                kind: AlertKind.OrderDue,
                values: { minutes: 60, number: '1042' },
            },
        ]);
        expect(await turnAt(subMinutes(START, 58))).toEqual([]);
    });

    it('is not told again after a delay of 15 minutes', async () => {
        await turnAt(subMinutes(START, 50));
        bookAt(addMinutes(START, 15));
        expect(await turnAt(subMinutes(START, 40))).toEqual([]);
    });

    it('is told again after a move to more than an hour away', async () => {
        await turnAt(subMinutes(START, 50));
        const later = addMinutes(START, 120);
        moveTo('log_far', later);
        expect(await turnAt(subMinutes(later, 61))).toEqual([]);
        expect(await turnAt(subMinutes(later, 60))).toMatchObject([
            { kind: AlertKind.OrderDue, subject: { event: 'log_far' } },
        ]);
    });

    it('is not told again after a move within the hour', async () => {
        await turnAt(subMinutes(START, 50));
        moveTo('log_near', addMinutes(START, 5));
        expect(await turnAt(subMinutes(START, 40))).toEqual([]);
    });

    it('is not told when it is ready', async () => {
        state = OrderState.Ready;
        expect(await turnAt(subMinutes(START, 30))).toEqual([]);
    });

    it.each([
        ['spring', '2027-03-28', '03:30', '2027-03-28T00:30:00.000Z'],
        ['autumn', '2027-10-31', '03:30', '2027-10-31T01:30:00.000Z'],
    ])(
        'is told 60 real minutes before in %s',
        async (_season, day, time, moment) => {
            bookAt(momentOf(day, time));
            const due = new Date(moment);
            expect(await turnAt(subMinutes(due, 1))).toEqual([]);
            expect(await turnAt(due)).toMatchObject([
                { values: { minutes: 60 } },
            ]);
        },
    );
});

describe('an order past its time', () => {
    const end = addMinutes(START, SLOT_MINUTES);

    it.each([OrderState.Preparing, OrderState.Ready])(
        'is told once while it is %s',
        async (present) => {
            state = present;
            expect(await turnAt(end)).toEqual([]);
            expect(await turnAt(addMinutes(end, 2))).toMatchObject([
                { kind: AlertKind.OrderOverdue, values: { minutes: 2 } },
            ]);
            expect(await turnAt(addMinutes(end, 4))).toEqual([]);
        },
    );

    it('says what is still to be collected', async () => {
        state = OrderState.Ready;
        calls.collect.mockReturnValue(1370);
        expect(await turnAt(addMinutes(end, 2))).toMatchObject([
            { values: { toCollectCents: 1370 } },
        ]);
    });

    it('is told again after a delay', async () => {
        await turnAt(addMinutes(end, 2));
        bookAt(addMinutes(START, 15));
        expect(await turnAt(addMinutes(end, 17))).toMatchObject([
            { kind: AlertKind.OrderOverdue },
        ]);
    });

    it('is left alone after a day or a pickup', async () => {
        expect(await turnAt(addMinutes(end, 24 * 60 + 1))).toEqual([]);
        state = OrderState.PickedUp;
        expect(await turnAt(addMinutes(end, 2))).toEqual([]);
    });
});

describe('what Telegram left behind', () => {
    it('is handled, and the cards are repaired', async () => {
        calls.readLeftOpen.mockResolvedValue(['one', 'two']);
        await turnAt(subMinutes(START, 90));
        expect(calls.handleSaved.mock.calls).toEqual([
            [scope, 'one'],
            [scope, 'two'],
        ]);
        expect(calls.repair).toHaveBeenCalledOnce();
    });

    it('does not stop the alerts, and fails the turn', async () => {
        calls.readLeftOpen.mockResolvedValue(['one', 'two']);
        calls.handleSaved.mockRejectedValueOnce(new Error('invented fault'));
        await expect(turnAt(subMinutes(START, 30))).rejects.toThrow(
            'Not every part',
        );
        expect(calls.handleSaved).toHaveBeenCalledTimes(2);
        expect(calls.raise).toHaveBeenCalledOnce();
        expect(calls.repair).toHaveBeenCalledOnce();
    });
});
