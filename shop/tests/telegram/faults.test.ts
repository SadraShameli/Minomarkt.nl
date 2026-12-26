import { Notice } from '@minomarkt/emails/chat/texts';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { TELEGRAM_MODULE } from '../../apps/medusa/src/modules/telegram/index.ts';
import type { TelegramService } from '../../apps/medusa/src/modules/telegram/service.ts';
import { repairCards } from '../../apps/medusa/src/workflows/telegram/repair-cards.ts';
import { FORUM_CHAT } from './pretend/server.ts';
import {
    OWNER,
    soon,
    STAFF,
    startTelegramShop,
    type TelegramShop,
} from './telegram-shop.ts';

const SECRET_HEADER = 'x-telegram-bot-api-secret-token';

let telegramShop: TelegramShop;

const telegramOf = ({ scope }: TelegramShop['shop']) =>
    scope.resolve<TelegramService>(TELEGRAM_MODULE);

function post(secret: string, number: number): Promise<Response> {
    const { shop, webhookPath } = telegramShop;
    return shop.ask(webhookPath, {
        body: JSON.stringify({ update_id: number }),
        headers: {
            'content-type': 'application/json',
            [SECRET_HEADER]: secret,
        },
        method: 'POST',
    });
}

beforeAll(async () => {
    telegramShop = await startTelegramShop();
});

afterAll(() => telegramShop.stop());

describe('the address for Telegram', () => {
    it('refuses a wrong secret and saves nothing', async () => {
        expect((await post('wrong', 1)).status).toBe(401);
        expect(
            await telegramOf(telegramShop.shop).listTelegramUpdates({
                number: 1,
            }),
        ).toEqual([]);
    });

    it('saves the same message once', async () => {
        const { secret, shop } = telegramShop;
        const answers = [await post(secret, 2), await post(secret, 2)];
        expect(answers.map(({ status }) => status)).toEqual([200, 200]);
        expect(
            await telegramOf(shop).listTelegramUpdates({ number: 2 }),
        ).toHaveLength(1);
    });
});

describe('Telegram that does not work along', () => {
    it.each(['wait', 'down'] as const)(
        'gets the card later when it says "%s"',
        async (mode) => {
            const { cardsIn, shop, telegram } = telegramShop;
            await telegram.act({ action: 'mode', mode });
            const order = await telegramShop.order();
            await telegram.act({ action: 'mode', mode: 'up' });
            await soon(async () => {
                await repairCards(shop.scope).run();
                expect(cardsIn(FORUM_CHAT, order.number)).toHaveLength(1);
            });
        },
    );

    it('marks a chat that refuses the bot', async () => {
        const { shop } = telegramShop;
        const telegram = telegramOf(shop);
        const closed = await telegram.createTelegramChats({
            bot: 'proefbot',
            chat_id: '1003',
            events: ['received'],
            forms: [],
            label: 'Nooit geopend',
            on: true,
            silent: false,
        });
        await telegramShop.order();
        await soon(async () => {
            const { last_fault } = await telegram.retrieveTelegramChat(
                closed.id,
            );
            expect(last_fault).toBe(AlertKind.BotBlocked);
        });
        await soon(() =>
            expect(
                [...telegramShop.telegram.messages.values()].filter(
                    ({ chatId, text }) =>
                        chatId === FORUM_CHAT &&
                        text.includes('Nooit geopend'),
                ),
            ).toHaveLength(1),
        );
    });
});

describe('a person', () => {
    it('is stopped after ten times the same command in a minute', async () => {
        const { say } = telegramShop;
        const texts: string[] = [];
        for (let turn = 0; turn < 11; turn += 1) {
            texts.push((await say(STAFF.id, '/hulp')).text);
        }
        expect(texts.at(9)).not.toContain(Notice.TooMany);
        expect(texts.at(10)).toContain(Notice.TooMany);
    });

    it('reads why the shop refused, with an order that does not exist', async () => {
        const { text } = await telegramShop.say(
            OWNER.id,
            '/bestelling 123456789',
        );
        expect(text).toContain('Bestelling #123456789 niet gevonden');
    });
});
