import { randomUUID } from 'node:crypto';

import { OrderState } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { subDays } from 'date-fns';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ORDERS_MODULE } from '../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../apps/medusa/src/modules/orders/service.ts';
import { PICKUP_MODULE } from '../../apps/medusa/src/modules/pickup/index.ts';
import type { PickupService } from '../../apps/medusa/src/modules/pickup/service.ts';
import { delayOrder } from '../../apps/medusa/src/workflows/orders/delay-order.ts';
import { takeStep } from '../../apps/medusa/src/workflows/staff-orders/staff-steps.ts';
import { forgetCard } from '../../apps/medusa/src/workflows/telegram/forget-card.ts';
import { FORUM_CHAT } from './pretend/server.ts';
import {
    type InventedOrder,
    OWNER,
    READY_CHAT,
    soon,
    STAFF,
    startTelegramShop,
    type TelegramShop,
} from './telegram-shop.ts';

let telegramShop: TelegramShop;

const recordsOf = ({ scope }: TelegramShop['shop']) =>
    scope.resolve<OrdersService>(ORDERS_MODULE);

function cardOf({ number }: InventedOrder, chat = FORUM_CHAT) {
    return soon(() => {
        const [card, ...others] = telegramShop.cardsIn(chat, number);
        if (!card) {
            throw new Error(`Order ${number} has no card in ${chat}`);
        }
        expect(others).toEqual([]);
        return card;
    });
}

function inputFor({ id }: InventedOrder) {
    return {
        actor: telegramShop.staff,
        channel: Channel.Dashboard,
        key: randomUUID(),
        orderId: id,
    };
}

async function step(
    order: InventedOrder,
    seenState: OrderState,
    to: typeof OrderState.Preparing | typeof OrderState.Ready,
): Promise<void> {
    await takeStep(telegramShop.shop.scope, to, {
        ...inputFor(order),
        seenState,
    });
}

beforeAll(async () => {
    telegramShop = await startTelegramShop();
});

afterAll(() => telegramShop.stop());

describe('the card of an order', () => {
    it('scenario 1: comes once, with sound, in each chat that chose it', async () => {
        const order = await telegramShop.order();
        const card = await cardOf(order);
        expect(card).toMatchObject({
            isProtected: true,
            isSilent: false,
            topic: expect.stringContaining('Bestellingen'),
        });
        expect(telegramShop.cardsIn(READY_CHAT, order.number)).toEqual([]);
    });

    it('scenario 2: two people press at once, and it happens once', async () => {
        const { press, shop, telegram } = telegramShop;
        const order = await telegramShop.order();
        const card = await cardOf(order);
        const before = telegram.notices.length;
        await Promise.all(
            [OWNER, STAFF].map(({ id }) =>
                press(id, card, `2:a:os:${order.number}.received.preparing`),
            ),
        );
        const texts = await soon(() => {
            const notices = telegram.notices.slice(before);
            expect(notices).toHaveLength(2);
            return notices.map(({ text }) => text);
        });
        expect(
            texts.filter((text) => text.includes('staat nu op')),
        ).toHaveLength(1);
        expect(
            texts.filter((text) => /Noor|Sam/.test(text)),
        ).toHaveLength(1);
        const changes = await recordsOf(shop).listOrderStateChanges({
            order_id: order.id,
            to_state: OrderState.Preparing,
        });
        expect(changes).toHaveLength(1);
    });

    it('scenario 3: a delay in the dashboard changes the same card', async () => {
        const { scope } = telegramShop.shop;
        const order = await telegramShop.order('19:00', '19:15');
        const { id } = await cardOf(order);
        const [booking] = await scope
            .resolve<PickupService>(PICKUP_MODULE)
            .listPickupBookings({ order_id: order.id });
        await delayOrder(scope).run({
            input: {
                ...inputFor(order),
                seenStart: booking?.starts_at.toISOString() ?? '',
            },
        });
        await soon(async () => {
            const card = await cardOf(order);
            expect(card.id).toBe(id);
            expect(card.text).toContain('19:15');
        });
    });

    it('scenario 4: a chat that chose only "ready" gets its card then', async () => {
        const order = await telegramShop.order();
        await cardOf(order);
        await step(order, OrderState.Received, OrderState.Preparing);
        await soon(async () => {
            expect((await cardOf(order)).text).toContain('👨‍🍳');
        });
        expect(telegramShop.cardsIn(READY_CHAT, order.number)).toEqual([]);
        await step(order, OrderState.Preparing, OrderState.Ready);
        const card = await cardOf(order, READY_CHAT);
        await telegramShop.press(
            STAFF.id,
            card,
            `2:a:os:${order.number}.ready.picked_up`,
        );
        await soon(async () => {
            const later = await cardOf(order, READY_CHAT);
            expect(later.id).toBe(card.id);
            expect(later.text).toContain('✅');
        });
    });

    it('scenario 11: a button of the old shop changes nothing', async () => {
        const { shop, telegram } = telegramShop;
        const order = await telegramShop.order();
        const old = `mino:prepare:${order.number}:0123abcd`;
        await telegram.call('7000000001', 'sendMessage', {
            chat_id: FORUM_CHAT,
            reply_markup: {
                inline_keyboard: [[{ callback_data: old, text: 'Oud' }]],
            },
            text: 'Kaart van de oude winkel',
        });
        const message = [...telegram.messages.values()].at(-1);
        if (!message) {
            throw new Error('The old card was not sent');
        }
        await telegramShop.press(STAFF.id, message, old);
        const answer = await soon(() => {
            const found = [...telegram.messages.values()].find(({ text }) =>
                text.includes('Deze knop is van de oude winkel'),
            );
            expect(found).toBeDefined();
            return found;
        });
        expect(answer?.buttons.flat()[0]?.callback_data).toBe(
            `2:s:oc:${order.number}:`,
        );
        const [record] = await recordsOf(shop).listOrderRecords({
            order_id: order.id,
        });
        expect(record?.state).toBe(OrderState.Received);
    });

    it('scenario 13: holds no personal data 90 days after the end', async () => {
        const { shop } = telegramShop;
        const order = await telegramShop.order();
        expect((await cardOf(order)).text).toContain('Verzonnen');
        const records = recordsOf(shop);
        const [record] = await records.listOrderRecords({
            order_id: order.id,
        });
        await records.updateOrderRecords({
            ended_at: subDays(new Date(), 91),
            id: record?.id ?? '',
            state: OrderState.PickedUp,
        });
        await forgetCard(shop.scope).run({ input: {} });
        const { buttons, text } = await cardOf(order);
        expect(text).not.toMatch(/Verzonnen|612345678|Soep/);
        expect(buttons).toEqual([]);
    });
});
