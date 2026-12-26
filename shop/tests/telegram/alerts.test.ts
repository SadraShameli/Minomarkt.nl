import { chatSamples } from '@minomarkt/emails/samples/index';
import {
    AlertKind,
    MessageChannel,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { sendDueMessages } from '../../apps/medusa/src/jobs/messages.ts';
import { watchOrders } from '../../apps/medusa/src/jobs/order-alerts.ts';
import { SYSTEM_MODULE } from '../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../apps/medusa/src/modules/system/service.ts';
import { TELEGRAM_MODULE } from '../../apps/medusa/src/modules/telegram/index.ts';
import type { TelegramService } from '../../apps/medusa/src/modules/telegram/service.ts';
import { raiseAlertAlone } from '../../apps/medusa/src/workflows/messages/raise-alert.ts';
import { takeStep } from '../../apps/medusa/src/workflows/staff-orders/staff-steps.ts';
import { FORUM_CHAT } from './pretend/server.ts';
import {
    READY_CHAT,
    soon,
    startTelegramShop,
    type TelegramShop,
} from './telegram-shop.ts';

const SOLD_OUT = 'Pizza Voorbeeld';

let telegramShop: TelegramShop;

function alertsIn(chat: string, words: string) {
    return [...telegramShop.telegram.messages.values()].filter(
        ({ chatId, from, text }) =>
            chatId === chat && from === null && text.includes(words),
    );
}

beforeAll(async () => {
    telegramShop = await startTelegramShop();
});

afterAll(() => telegramShop.stop());

describe('alerts and cards', () => {
    it('scenario 10: after Telegram was down each arrives once, up to date', async () => {
        const { cardsIn, shop, staff, telegram } = telegramShop;
        const system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
        const order = await telegramShop.order();
        await soon(() =>
            expect(cardsIn(FORUM_CHAT, order.number)).toHaveLength(1),
        );
        await telegram.act({ action: 'mode', mode: 'down' });
        await takeStep(shop.scope, OrderState.Preparing, {
            actor: staff,
            channel: Channel.Dashboard,
            key: `down-${order.id}`,
            orderId: order.id,
            seenState: OrderState.Received,
        });
        const [sample] = chatSamples[AlertKind.StockOut] ?? [];
        await raiseAlertAlone(shop.scope).run({
            input: {
                kind: AlertKind.StockOut,
                subject: { id: 'prod_pizza', type: 'dish' },
                values: z.looseObject({}).parse(sample?.values),
            },
        });
        const readWaiting = () =>
            system.listMessages({
                channel: MessageChannel.Telegram,
                kind: AlertKind.StockOut,
                state: MessageState.Open,
            });
        const waiting = await soon(async () => {
            const rows = await readWaiting();
            expect(rows).toHaveLength(4);
            expect(rows.every(({ attempts }) => attempts === 1)).toBe(true);
            return rows;
        });
        await telegram.act({ action: 'mode', mode: 'up' });
        await system.updateMessages(
            waiting.map(({ id }) => ({ due_at: new Date(), id })),
        );
        await watchOrders(shop.scope);
        await sendDueMessages(shop.scope);
        await sendDueMessages(shop.scope);
        await soon(() => {
            expect(alertsIn(FORUM_CHAT, SOLD_OUT)).toHaveLength(1);
            expect(alertsIn(READY_CHAT, SOLD_OUT)).toHaveLength(1);
            const [card, ...others] = cardsIn(FORUM_CHAT, order.number);
            expect(card?.text).toContain('👨‍🍳');
            expect(others).toEqual([]);
        });
    });

    it('goes to the group itself when a topic was deleted', async () => {
        const { cardsIn, telegram } = telegramShop;
        await telegram.act({ action: 'removeTopics', chatId: FORUM_CHAT });
        const order = await telegramShop.order();
        await soon(() =>
            expect(cardsIn(FORUM_CHAT, order.number)).toMatchObject([
                { topic: null },
            ]),
        );
    });

    it('scenario 12: the other chats go on and hear which group lost the bot', async () => {
        const { cardsIn, shop, staff, telegram } = telegramShop;
        await telegram.act({ action: 'removeBot', chatId: FORUM_CHAT });
        await soon(() =>
            expect(
                alertsIn(READY_CHAT, 'De bot is verwijderd uit Keuken'),
            ).toHaveLength(1),
        );
        const order = await telegramShop.order();
        for (const [seenState, to] of [
            [OrderState.Received, OrderState.Preparing],
            [OrderState.Preparing, OrderState.Ready],
        ] as const) {
            await takeStep(shop.scope, to, {
                actor: staff,
                channel: Channel.Dashboard,
                key: `${to}-${order.id}`,
                orderId: order.id,
                seenState,
            });
        }
        await soon(() =>
            expect(cardsIn(READY_CHAT, order.number)).toHaveLength(1),
        );
        expect(cardsIn(FORUM_CHAT, order.number)).toEqual([]);
        expect(alertsIn(READY_CHAT, 'Telegram-bot geblokkeerd')).toEqual([]);
    });

    it('makes the topics after the bot came back as administrator', async () => {
        const { cardsIn, shop, telegram } = telegramShop;
        const readTopics = async () => {
            const [chat] = await shop.scope
                .resolve<TelegramService>(TELEGRAM_MODULE)
                .listTelegramChats({ chat_id: FORUM_CHAT });
            return chat?.topics;
        };
        const before = await readTopics();
        await telegram.act({ action: 'addBot', chatId: FORUM_CHAT });
        await soon(() =>
            expect(
                alertsIn(READY_CHAT, 'De bot is beheerder van Keuken'),
            ).toHaveLength(1),
        );
        await soon(async () =>
            expect(await readTopics()).not.toEqual(before),
        );
        const order = await telegramShop.order();
        await soon(() =>
            expect(cardsIn(FORUM_CHAT, order.number)).toMatchObject([
                { topic: expect.stringContaining('Bestellingen') },
            ]),
        );
    });
});
