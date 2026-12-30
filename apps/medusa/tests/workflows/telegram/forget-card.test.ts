import { asValue } from '@medusajs/framework/awilix';
import { createMedusaContainer, Modules } from '@medusajs/framework/utils';
import { ORDER } from '@minomarkt/medusa/tests/workflows/staff-orders/invent-facts';
import { OrderState } from '@minomarkt/shared/values/order';
import { Api } from 'grammy';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ORDERS_MODULE } from '~/modules/orders/index';
import { SYSTEM_MODULE } from '~/modules/system/index';
import { TELEGRAM_MODULE } from '~/modules/telegram/index';
import { connectBot } from '~/telegram/connection';
import { forgetCard } from '~/workflows/telegram/forget-card';
import { forgetMessages } from '~/workflows/telegram/forget-messages';
import { moveChat } from '~/workflows/telegram/move-chat';

const { raise } = vi.hoisted(() => ({ raise: vi.fn() }));

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));
vi.mock('~/telegram/connection', () => ({
    connectBot: vi.fn(),
}));
vi.mock('~/workflows/messages/raise-alert', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    const step = sdk.createStep(
        'raise-alert',
        async (alert: Record<string, unknown>) => {
            raise(alert);
            return new sdk.StepResponse(null);
        },
    );
    return {
        raiseAlert: (kind: string, subject: unknown, values: unknown) =>
            step({ kind, subject, values }),
    };
});

const GROUP = { bot: 'kitchen', chat_id: '-100', id: 'tgchat_1' };

const telegram = {
    listTelegramCards: vi.fn(),
    listTelegramChats: vi.fn(),
    listTelegramSessions: vi.fn(),
    deleteTelegramSessions: vi.fn(),
    updateTelegramCards: vi.fn(),
    updateTelegramChats: vi.fn(),
};
const system = { listMessages: vi.fn(), updateMessages: vi.fn() };
const orders = { listOrderLineAmounts: vi.fn(), listOrderRecords: vi.fn() };

let calls: { method: string; payload: Record<string, unknown> }[];
let status: number;

const scope = createMedusaContainer();
scope.register(TELEGRAM_MODULE, asValue(telegram));
scope.register(SYSTEM_MODULE, asValue(system));
scope.register(ORDERS_MODULE, asValue(orders));
scope.register(
    Modules.LOCKING,
    asValue({ execute: (_: string, work: () => unknown) => work() }),
);

beforeEach(() => {
    vi.resetAllMocks();
    calls = [];
    status = 200;
    const api = new Api('1:invented-token');
    api.config.use(async (_, method, payload) => {
        calls.push({ method, payload: { ...payload } });
        return (
            status === 200
                ? { ok: true, result: true }
                : { description: 'invented', error_code: status, ok: false }
        ) as never;
    });
    vi.mocked(connectBot).mockResolvedValue({
        api,
        bot: 'kitchen',
        client: {},
        token: '1:invented-token',
    });
    telegram.listTelegramCards.mockResolvedValue([
        {
            chat: GROUP,
            fingerprint: 'picked_up:abc',
            id: 'tgcard_1',
            message_id: 55,
            order_id: ORDER,
        },
    ]);
    telegram.listTelegramChats.mockResolvedValue([GROUP]);
    telegram.listTelegramSessions.mockResolvedValue([]);
    system.listMessages.mockResolvedValue([]);
    orders.listOrderRecords.mockResolvedValue([
        { order_id: ORDER, state: OrderState.PickedUp, visible_number: 1042 },
    ]);
    orders.listOrderLineAmounts.mockResolvedValue([
        { net_cents: 1090, order_id: ORDER },
        { net_cents: 25, order_id: ORDER },
    ]);
});

describe('forget-card', () => {
    it('leaves only number, state and total', async () => {
        const result = await forgetCard(scope, {});
        expect(result).toEqual({ done: 1, failed: 0 });
        const payload = calls[0]?.payload;
        expect(payload).toMatchObject({ chat_id: '-100', message_id: 55 });
        expect(payload?.text).toMatch(/#1042 · Opgehaald/);
        expect(payload?.text).toMatch(/11,15/);
        expect(payload?.text).not.toMatch(/Anna|Soep|\+31/);
        expect(payload).not.toHaveProperty('reply_markup');
        expect(telegram.updateTelegramCards).toHaveBeenCalledWith({
            fingerprint: 'forgotten:forgotten',
            id: 'tgcard_1',
        });
    });

    it('takes the orders that ended 90 days ago', async () => {
        await forgetCard(scope, {});
        const [[{ ended_at }]] = orders.listOrderRecords.mock.calls as [
            [{ ended_at: { $lte: Date } }],
        ];
        const days = (Date.now() - ended_at.$lte.getTime()) / 86_400_000;
        expect(Math.round(days)).toBe(90);
    });

    it('takes the orders of one person at once', async () => {
        await forgetCard(scope, { orderIds: [ORDER] });
        expect(orders.listOrderRecords).toHaveBeenCalledExactlyOnceWith(
            { order_id: [ORDER] },
            expect.anything(),
        );
        expect(calls).toHaveLength(1);
    });

    it('reads the orders of all cards at once', async () => {
        telegram.listTelegramCards.mockResolvedValue(
            ['order_a', 'order_a', 'order_b', 'order_gone'].map(
                (order_id, place) => ({
                    chat: GROUP,
                    fingerprint: null,
                    id: `tgcard_${place}`,
                    message_id: 60 + place,
                    order_id,
                }),
            ),
        );
        orders.listOrderRecords.mockResolvedValue(
            ['order_a', 'order_b'].map((order_id) => ({
                order_id,
                state: OrderState.PickedUp,
                visible_number: 1042,
            })),
        );
        const result = await forgetCard(scope, {
            orderIds: ['order_a', 'order_b', 'order_gone'],
        });
        expect(result).toEqual({ done: 3, failed: 1 });
        expect(orders.listOrderRecords).toHaveBeenCalledOnce();
        expect(orders.listOrderLineAmounts).toHaveBeenCalledExactlyOnceWith(
            { order_id: ['order_a', 'order_b', 'order_gone'] },
            expect.anything(),
        );
    });

    it.each([
        [403, { done: 1, failed: 0 }],
        [400, { done: 1, failed: 0 }],
        [502, { done: 0, failed: 1 }],
    ])('counts the answer %i', async (answer, counted) => {
        status = answer;
        const result = await forgetCard(scope, {});
        expect(result).toEqual(counted);
        expect(telegram.updateTelegramCards).toHaveBeenCalledTimes(
            counted.done,
        );
    });
});

describe('forget-messages', () => {
    it('empties alerts with personal data, once', async () => {
        system.listMessages.mockResolvedValue([
            { id: 'msg_1', place: 'tgchat_1', service_number: '77' },
        ]);
        await forgetMessages(scope);
        expect(system.listMessages).toHaveBeenCalledWith(
            expect.objectContaining({
                $or: [
                    { subject: { $like: 'order:%' } },
                    {
                        kind: expect.arrayContaining([
                            'account_new',
                            'request_new',
                            'sms_failed',
                            'stock_below',
                            'points_negative',
                        ]),
                    },
                ],
            }),
            expect.anything(),
        );
        expect(calls[0]).toMatchObject({
            method: 'editMessageText',
            payload: { chat_id: '-100', message_id: 77 },
        });
        expect(system.updateMessages).toHaveBeenCalledWith({
            id: 'msg_1',
            service_number: null,
        });
    });

    it('empties screens and files in an own chat', async () => {
        telegram.listTelegramSessions.mockResolvedValue(
            [false, true].map((isFile) => ({
                content: {
                    bot: 'kitchen',
                    chat: '1001',
                    isFile,
                    messageId: isFile ? 6 : 5,
                },
            })),
        );
        const result = await forgetMessages(scope);
        expect(result).toEqual({ done: 2, failed: 0 });
        expect(calls.map(({ method }) => method)).toEqual([
            'editMessageText',
            'editMessageMedia',
        ]);
        expect(telegram.deleteTelegramSessions).toHaveBeenCalledWith({
            key: 'shown:kitchen:1001:6',
        });
    });
});

describe('move-chat', () => {
    const input = { bot: 'kitchen', from: '-100', to: '-200' };

    beforeEach(() => {
        telegram.listTelegramChats.mockImplementation(
            async ({ chat_id }: { chat_id: string }) =>
                chat_id === '-100'
                    ? [{ ...GROUP, label: 'Keuken', topics: { orders: 7 } }]
                    : [],
        );
        system.listMessages.mockResolvedValue([
            { id: 'msg_1', service_number: '77' },
        ]);
    });

    it('changes the number and tells it', async () => {
        await moveChat(scope).run({ input });
        expect(telegram.updateTelegramChats).toHaveBeenCalledWith({
            chat_id: '-200',
            id: 'tgchat_1',
            topics: null,
        });
        expect(raise).toHaveBeenCalledExactlyOnceWith({
            kind: 'chat_renumbered',
            subject: {
                event: '-200',
                id: 'tgchat_1',
                type: 'telegram_chat',
            },
            values: { chat: 'Keuken' },
        });
    });

    it('never uses an old message number in the new group', async () => {
        await moveChat(scope).run({ input });
        expect(telegram.updateTelegramCards).toHaveBeenCalledWith([
            { id: 'tgcard_1', message_id: 0 },
        ]);
        expect(system.updateMessages).toHaveBeenCalledWith([
            { id: 'msg_1', service_number: null },
        ]);
    });

    it('does nothing the second time', async () => {
        telegram.listTelegramChats.mockResolvedValue([]);
        await moveChat(scope).run({ input });
        expect(telegram.updateTelegramChats).not.toHaveBeenCalled();
        expect(raise).not.toHaveBeenCalled();
    });
});
