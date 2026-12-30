import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    at,
    inventChange,
    inventFacts,
    inventRecord,
    ORDER,
} from '@minomarkt/medusa/tests/workflows/staff-orders/invent-facts';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { ChatEvent } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { Api } from 'grammy';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { FORGOTTEN_MARK } from '~/telegram/card';
import { connectBot } from '~/telegram/connection';
import { readOpenChats } from '~/workflows/messages/open-chats';
import {
    assembleOrder,
    readOrder,
} from '~/workflows/staff-orders/read/read-order';
import { syncCards } from '~/workflows/telegram/sync-card';

const { clear, move, report } = vi.hoisted(() => ({
    clear: vi.fn(),
    move: vi.fn(),
    report: vi.fn(),
}));

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));
vi.mock('~/workflows/telegram/move-chat', () => ({
    moveChat: () => ({ run: move }),
}));
vi.mock('~/telegram/connection', () => ({
    connectBot: vi.fn(),
}));
vi.mock('~/workflows/messages/open-chats', () => ({
    readOpenChats: vi.fn(),
}));
vi.mock('~/workflows/messages/blocked-chat', () => ({
    clearBlockedChat: () => ({ run: clear }),
    reportBlockedChat: () => ({ run: report }),
}));
vi.mock('~/workflows/staff-orders/read/read-order', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    readOrder: vi.fn(),
}));

interface Card {
    chat_id: string;
    fingerprint: string;
    id: string;
    message_id: number;
    order_id: string;
}

const STEPS = [
    inventChange(null, OrderState.Received, '10:02'),
    inventChange(OrderState.Received, OrderState.Preparing, '15:00'),
    inventChange(OrderState.Preparing, OrderState.Ready, '16:00'),
];

let calls: { method: string; payload: Record<string, unknown> }[];
let cards: Card[];
let refuse: (
    method: string,
    payload: object,
) => {
    description: string;
    error_code: number;
    parameters?: object;
} | null;

const telegram = {
    createTelegramCards: async (card: Omit<Card, 'id'>) => {
        cards.push({ ...card, id: `tgcard_${cards.length + 1}` });
    },
    listTelegramCards: async (wanted: Partial<Card>) =>
        cards.filter(
            ({ chat_id, order_id }) =>
                order_id === wanted.order_id &&
                (wanted.chat_id === undefined || chat_id === wanted.chat_id),
        ),
    updateTelegramCards: async (change: Partial<Card>) => {
        Object.assign(cards.find(({ id }) => id === change.id) ?? {}, change);
    },
};
const scope = {
    resolve: (name: string) =>
        name === Modules.LOCKING
            ? { execute: (_: string, work: () => unknown) => work() }
            : telegram,
} as unknown as MedusaContainer;

function chat(values: object = {}) {
    return {
        bot: 'kitchen',
        chat_id: '-100',
        created_at: at('09:00'),
        events: [ChatEvent.Received],
        id: 'tgchat_1',
        last_fault: null,
        silent: false,
        topics: { orders: 7 },
        ...values,
    };
}

function show(...chats: object[]): void {
    vi.mocked(readOpenChats).mockResolvedValue(chats as never);
}

function orderIs(step: number, minutesLater = 0): void {
    const changes = STEPS.slice(0, step);
    const facts = inventFacts();
    const booking = facts.booking && {
        ...facts.booking,
        starts_at: new Date(at('17:00').getTime() + minutesLater * 60_000),
    };
    const order: OrderForStaff = assembleOrder({
        ...facts,
        booking,
        changes,
        record: inventRecord({ state: changes.at(-1)?.to_state }),
    });
    vi.mocked(readOrder).mockResolvedValue(order);
}

const sync = async () => syncCards(scope, ORDER, await readOpenChats(scope));
const methods = () => calls.map(({ method }) => method);

beforeEach(() => {
    vi.clearAllMocks();
    calls = [];
    cards = [];
    refuse = () => null;
    let number = 50;
    const api = new Api('1:invented-token');
    api.config.use(async (_, method, payload) => {
        calls.push({ method, payload: { ...payload } });
        const refusal = refuse(method, payload);
        number += 1;
        return (
            refusal
                ? { ok: false, ...refusal }
                : { ok: true, result: { message_id: number } }
        ) as never;
    });
    vi.mocked(connectBot).mockResolvedValue({
        api,
        bot: 'kitchen',
        client: {},
        token: '1:invented-token',
    });
    show(chat());
    orderIs(1);
});

describe('one card per order and chat', () => {
    it('is posted with sound in the topic, once', async () => {
        await sync();
        await sync();
        expect(calls).toEqual([
            {
                method: 'sendMessage',
                payload: expect.objectContaining({
                    chat_id: '-100',
                    disable_notification: false,
                    message_thread_id: 7,
                    protect_content: true,
                }) as unknown,
            },
        ]);
        expect(cards).toHaveLength(1);
    });

    it('shows expiry to cancellation subscribers', async () => {
        show(chat({ events: [ChatEvent.Cancelled] }));
        const state = OrderState.PaymentExpired;
        const order = assembleOrder(
            inventFacts({
                changes: [
                    inventChange(null, OrderState.WaitingForPayment, '10:02'),
                    inventChange(OrderState.WaitingForPayment, state, '10:17'),
                ],
                record: inventRecord({ state, received_at: null }),
            }),
        );
        vi.mocked(readOrder).mockResolvedValue(order);
        await sync();
        await sync();
        expect(methods()).toEqual(['sendMessage']);
        expect(calls[0]?.payload.text).toContain('Niet betaald');
        expect(calls[0]?.payload.text).toContain('anna@example.test');
    });

    it('is changed, not posted again, after a delay', async () => {
        await sync();
        orderIs(1, 15);
        await sync();
        expect(methods()).toEqual(['sendMessage', 'editMessageText']);
        expect(cards).toHaveLength(1);
    });

    it('is read once for all chats when nothing changed', async () => {
        show(chat(), chat({ chat_id: '-200', id: 'tgchat_2' }));
        await sync();
        vi.mocked(readOrder).mockClear();
        vi.mocked(connectBot).mockClear();
        await sync();
        expect(readOrder).toHaveBeenCalledOnce();
        expect(connectBot).not.toHaveBeenCalled();
        expect(methods()).toEqual(['sendMessage', 'sendMessage']);
    });

    it('is not filled again after its personal data was removed', async () => {
        await sync();
        for (const card of cards) {
            card.fingerprint = FORGOTTEN_MARK;
        }
        orderIs(3);
        await sync();
        expect(methods()).toEqual(['sendMessage']);
    });

    it('appears first at the event that the chat chose', async () => {
        show(chat({ events: [ChatEvent.Ready] }));
        await sync();
        orderIs(2);
        await sync();
        expect(calls).toEqual([]);
        orderIs(3);
        await sync();
        expect(methods()).toEqual(['sendMessage']);
    });

    it('is posted later when Telegram was down', async () => {
        refuse = () => ({ description: 'Bad Gateway', error_code: 502 });
        expect(await sync()).toBe(1);
        refuse = () => null;
        orderIs(2);
        expect(await sync()).toBe(0);
        expect(cards).toHaveLength(1);
    });

    it('is not posted for what happened before the chat existed', async () => {
        show(chat({ created_at: at('12:00') }));
        await sync();
        expect(calls).toEqual([]);
    });
});

describe('a card that someone deleted', () => {
    beforeEach(async () => {
        show(chat({ events: [ChatEvent.Received, ChatEvent.Ready] }));
        await sync();
        calls = [];
        refuse = (method) =>
            method === 'editMessageText'
                ? {
                      description: 'Bad Request: message to edit not found',
                      error_code: 400,
                  }
                : null;
    });

    it('does not come back at a plain change', async () => {
        orderIs(1, 15);
        await sync();
        await sync();
        expect(methods()).toEqual(['editMessageText']);
    });

    it('comes back at the next event of that chat', async () => {
        orderIs(3);
        await sync();
        expect(methods()).toEqual(['editMessageText', 'sendMessage']);
        expect(cards).toHaveLength(1);
    });
});

describe('a chat with trouble', () => {
    it('gets the card in the group when its topic is gone', async () => {
        refuse = (_, payload) =>
            'message_thread_id' in payload &&
            payload.message_thread_id !== undefined
                ? {
                      description: 'Bad Request: message thread not found',
                      error_code: 400,
                  }
                : null;
        await sync();
        expect(cards).toHaveLength(1);
    });

    it('that removed the bot leaves the others their card', async () => {
        show(chat(), chat({ chat_id: '-200', id: 'tgchat_2' }));
        refuse = (_, payload) =>
            'chat_id' in payload && payload.chat_id === '-100'
                ? { description: 'Forbidden: bot was kicked', error_code: 403 }
                : null;
        expect(await sync()).toBe(0);
        expect(cards.map(({ chat_id }) => chat_id)).toEqual(['tgchat_2']);
        expect(report).toHaveBeenCalledExactlyOnceWith({
            input: { bot: 'kitchen', chat: '-100' },
        });
    });

    it('with a new number is changed, and tried again', async () => {
        refuse = () => ({
            description: 'Bad Request: group chat was upgraded',
            error_code: 400,
            parameters: { migrate_to_chat_id: -200 },
        });
        expect(await sync()).toBe(1);
        expect(move).toHaveBeenCalledExactlyOnceWith({
            input: { bot: 'kitchen', from: '-100', to: '-200' },
        });
        expect(report).not.toHaveBeenCalled();
    });

    it('takes the mark away when it works again', async () => {
        show(chat({ last_fault: 'bot_blocked' }));
        await sync();
        expect(clear).toHaveBeenCalledOnce();
    });
});
