import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    AlertKind,
    ChatEvent,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { BookingState, OrderState } from '@minomarkt/shared/values/order';
import { ActionResult } from '@minomarkt/shared/values/staff-actions';
import { addMinutes, subDays, subHours, subMinutes } from 'date-fns';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ORDERS_MODULE } from '~/modules/orders/index';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import { PEOPLE_MODULE } from '~/modules/people/index';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import { STAFF_MODULE } from '~/modules/staff/index';
import { SYSTEM_MODULE } from '~/modules/system/index';
import { isSmsOn } from '~/modules/system/settings/services-on';
import { readOpenChats } from '~/workflows/messages/open-chats';
import {
    nameOfChat,
    readCardsToRepair,
} from '~/workflows/telegram/read/cards-to-repair';

vi.mock('~/modules/system/settings/services-on', () => ({
    isSmsOn: vi.fn(),
}));
vi.mock('~/workflows/messages/open-chats', () => ({
    readOpenChats: vi.fn(),
}));

type Row = Readonly<Record<string, unknown>>;

const Tables = {
    Actions: 'actions',
    Blocks: 'blocks',
    Bookings: 'bookings',
    Changes: 'changes',
    Chargebacks: 'chargebacks',
    Messages: 'messages',
    Notes: 'notes',
    Orders: 'orders',
    Payments: 'payments',
    Profiles: 'profiles',
    Records: 'records',
    Refunds: 'refunds',
    Runs: 'runs',
} as const;
type Tables = (typeof Tables)[keyof typeof Tables];

const NOW = new Date('2027-01-09T17:00:00Z');
const SWITCH = subDays(NOW, 30);
const LAST_TURN = subMinutes(NOW, 2);
const BEFORE_LAST_TURN = subMinutes(NOW, 10);
const JUST_NOW = subMinutes(NOW, 1);

let tables: Record<Tables, Row[]>;

function fits(value: unknown, wanted: unknown): boolean {
    if (Array.isArray(wanted)) {
        return wanted.includes(value);
    }
    if (typeof wanted !== 'object' || wanted === null) {
        return value === wanted;
    }
    return Object.entries(wanted).every(([sign, limit]) => {
        switch (sign) {
            case '$gte': {
                return (value as Date | string) >= limit;
            }
            case '$lte': {
                return (value as Date | string) <= limit;
            }
            case '$ne': {
                return value !== limit;
            }
            default: {
                throw new Error(`The test does not know ${sign}`);
            }
        }
    });
}

function matches(row: Row, filter: Row): boolean {
    return Object.entries(filter).every(([name, wanted]) =>
        name === '$or'
            ? (wanted as Row[]).some((one) => matches(row, one))
            : fits(row[name], wanted),
    );
}

const list = (table: Tables) =>
    vi.fn(async (filter: Row) =>
        tables[table].filter((row) => matches(row, filter)),
    );

const PARTS: Readonly<Record<string, unknown>> = {
    [Modules.ORDER]: { listOrders: list(Tables.Orders) },
    [ORDERS_MODULE]: {
        listOrderNotes: list(Tables.Notes),
        listOrderRecords: list(Tables.Records),
        listOrderStateChanges: list(Tables.Changes),
    },
    [PAYMENTS_MODULE]: {
        listChargebacks: list(Tables.Chargebacks),
        listMolliePayments: list(Tables.Payments),
        listRefundRecords: list(Tables.Refunds),
    },
    [PEOPLE_MODULE]: {
        listBlockedAddresses: list(Tables.Blocks),
        listCustomerProfiles: list(Tables.Profiles),
    },
    [PICKUP_MODULE]: { listPickupBookings: list(Tables.Bookings) },
    [STAFF_MODULE]: { listActionLogs: list(Tables.Actions) },
    [SYSTEM_MODULE]: {
        listJobRuns: list(Tables.Runs),
        listMessages: list(Tables.Messages),
    },
};

const scope = {
    resolve: (name: string) => PARTS[name],
} as unknown as MedusaContainer;

function chat(values: object = {}) {
    return {
        created_at: SWITCH,
        events: [ChatEvent.Received],
        id: 'tgchat_1',
        last_fault: null,
        ...values,
    };
}

function show(...chats: object[]): void {
    vi.mocked(readOpenChats).mockResolvedValue(chats as never);
}

function lastTurn(values: object = {}): void {
    tables.runs = [
        {
            complete: true,
            job: 'order-alerts',
            result: {
                cards: {
                    chats: [nameOfChat(chat())],
                    left: {},
                    sms: true,
                    ...values,
                },
            },
            started_at: LAST_TURN,
        },
    ];
}

const wanted = async (now = NOW) =>
    (await readCardsToRepair(scope, now)).orderIds;

beforeEach(() => {
    tables = {
        actions: [],
        blocks: [],
        bookings: [],
        changes: [],
        chargebacks: [],
        messages: [],
        notes: [],
        orders: [],
        payments: [],
        profiles: [],
        records: [
            { order_id: 'order_open', state: OrderState.Ready },
            { order_id: 'order_done', state: OrderState.PickedUp },
        ],
        refunds: [],
        runs: [],
    };
    vi.mocked(isSmsOn).mockResolvedValue(true);
    show(chat());
    lastTurn();
});

describe('a turn in which nothing changed', () => {
    it('looks at no order, also when orders are open', async () => {
        tables.changes = [
            { changed_at: BEFORE_LAST_TURN, order_id: 'order_open' },
        ];
        expect(await wanted()).toEqual([]);
    });

    it('does nothing without a chat', async () => {
        show();
        lastTurn({ left: { order_open: JUST_NOW.toISOString() } });
        expect(await wanted()).toEqual([]);
    });
});

describe('what can change a card since the last turn', () => {
    it.each<[string, Tables, Row]>([
        ['a step', Tables.Changes, { changed_at: JUST_NOW }],
        ['a note', Tables.Notes, { created_at: JUST_NOW }],
        [
            'a move, a delay or another name',
            Tables.Actions,
            {
                result: ActionResult.Done,
                subject: 'order_done',
                time: JUST_NOW,
            },
        ],
        ['a payment', Tables.Payments, { updated_at: JUST_NOW }],
        [
            'an alert on the card',
            Tables.Messages,
            {
                due_at: JUST_NOW,
                kind: AlertKind.SmsFailed,
                place: 'dashboard',
                state: MessageState.Sent,
                subject: 'order:order_done',
            },
        ],
    ])('is %s', async (_, table, row) => {
        tables[table] = [{ order_id: 'order_done', ...row }];
        expect(await wanted()).toEqual(['order_done']);
    });

    it('is a refund long after the pickup', async () => {
        tables.changes = [
            { changed_at: subDays(NOW, 2), order_id: 'order_done' },
        ];
        tables.refunds = [{ order_id: 'order_done', updated_at: JUST_NOW }];
        expect(await wanted()).toEqual(['order_done']);
    });

    it('is money that a bank took back', async () => {
        tables.payments = [
            { id: 'molpay_1', order_id: 'order_done', updated_at: SWITCH },
        ];
        tables.chargebacks = [
            { mollie_payment_id: 'molpay_1', updated_at: JUST_NOW },
        ];
        expect(await wanted()).toEqual(['order_done']);
    });

    it('is an allergen of the customer, only on open orders', async () => {
        tables.profiles = [{ customer_id: 'cus_1', updated_at: JUST_NOW }];
        tables.orders = ['order_open', 'order_done'].map((id) => ({
            customer_id: 'cus_1',
            id,
        }));
        expect(await wanted()).toEqual(['order_open']);
    });

    it('is the end of the pickup time, once', async () => {
        tables.bookings = ['order_open', 'order_done'].map((order_id) => ({
            day: '2027-01-09',
            ends_at: JUST_NOW,
            order_id,
            state: BookingState.Active,
        }));
        expect(await wanted()).toEqual(['order_open']);
        tables.runs = tables.runs.map((run) => ({
            ...run,
            started_at: addMinutes(NOW, 2),
        }));
        expect(await wanted(addMinutes(NOW, 4))).toEqual([]);
    });
});

describe('whether the customer gets messages', () => {
    const person = (email_key: string | null, phone_key: string | null) => ({
        email_key,
        phone_key,
        state: OrderState.Received,
    });

    beforeEach(() => {
        tables.records = [
            { order_id: 'order_mail', ...person('key_good', 'phone_1') },
            { order_id: 'order_blocked', ...person('key_blocked', 'phone_2') },
            { order_id: 'order_phone', ...person(null, 'phone_3') },
            { order_id: 'order_nothing', ...person(null, null) },
            {
                order_id: 'order_past',
                ...person('key_blocked', 'phone_2'),
                state: OrderState.PickedUp,
            },
        ];
        tables.blocks = [
            {
                email_key: 'key_blocked',
                released_by: null,
                updated_at: BEFORE_LAST_TURN,
            },
        ];
    });

    it('is not looked at when nothing changed', async () => {
        expect(await wanted()).toEqual([]);
    });

    it.each([
        ['blocked', null],
        ['free again', 'lettermint'],
    ])(
        'changes for the open orders of an address that is %s',
        async (_, released_by) => {
            tables.blocks = [
                {
                    email_key: 'key_blocked',
                    released_by,
                    updated_at: JUST_NOW,
                },
            ];
            expect(await wanted()).toEqual(['order_blocked']);
        },
    );

    it.each([true, false])(
        'changes once when SMS goes to %s, only without a good address',
        async (sms) => {
            vi.mocked(isSmsOn).mockResolvedValue(sms);
            lastTurn({ sms: !sms });
            const found = await readCardsToRepair(scope, NOW);
            expect(found.orderIds).toEqual(['order_blocked', 'order_phone']);
            expect(found.sms).toBe(sms);
            lastTurn({ sms: found.sms });
            expect(await wanted()).toEqual([]);
        },
    );
});

describe('a card that stayed behind', () => {
    it('is tried again, for a day', async () => {
        lastTurn({
            left: {
                order_done: subHours(NOW, 3).toISOString(),
                order_open: subHours(NOW, 25).toISOString(),
            },
        });
        const { left, orderIds } = await readCardsToRepair(scope, NOW);
        expect(orderIds).toEqual(['order_done']);
        expect(Object.keys(left)).toEqual(['order_done']);
    });
});

describe('a chat that was not there in the last turn', () => {
    it.each<[string, () => void]>([
        ['new', () => lastTurn({ chats: [] })],
        [
            'for other moments',
            () => show(chat({ events: [ChatEvent.Received, ChatEvent.Ready] })),
        ],
        ['beside another one', () => show(chat(), chat({ id: 'tgchat_2' }))],
    ])('gets every open order looked at: %s', async (_, arrange) => {
        arrange();
        expect(await wanted()).toEqual(['order_open']);
    });

    it('is left alone while it refuses the bot', async () => {
        show(chat(), chat({ id: 'tgchat_2', last_fault: 'bot_blocked' }));
        const { chats, orderIds } = await readCardsToRepair(scope, NOW);
        expect(chats.map(({ id }) => id)).toEqual(['tgchat_1']);
        expect(orderIds).toEqual([]);
    });
});

describe('the first minutes after the switch', () => {
    const MOVED = 5000;
    const OPEN = 3;
    const MOVED_AT = subMinutes(NOW, 90);
    const CHATS_AT = subMinutes(NOW, 60);

    beforeEach(() => {
        const ids = Array.from(
            { length: MOVED },
            (_, place) => `order_${place}`,
        );
        const old = (place: number) =>
            subHours(NOW, place < OPEN ? 4 : 5 + place);
        tables.records = ids.map((order_id, place) => ({
            order_id,
            state: place < OPEN ? OrderState.Received : OrderState.PickedUp,
            updated_at: MOVED_AT,
        }));
        tables.changes = ids.map((order_id, place) => ({
            changed_at: old(place),
            order_id,
        }));
        tables.notes = ids.map((order_id, place) => ({
            created_at: old(place),
            order_id,
        }));
        tables.payments = ids.map((order_id) => ({
            id: `molpay_${order_id}`,
            order_id,
            updated_at: MOVED_AT,
        }));
        tables.bookings = ids.map((order_id, place) => ({
            day: '2027-01-09',
            ends_at: old(place),
            order_id,
            state: place < OPEN ? BookingState.Active : BookingState.Freed,
        }));
        tables.runs = [];
        show(chat({ created_at: CHATS_AT }));
    });

    it('look at the open orders only, once', async () => {
        expect(await wanted()).toEqual(['order_0', 'order_1', 'order_2']);
        lastTurn();
        expect(await wanted()).toEqual([]);
    });
});
