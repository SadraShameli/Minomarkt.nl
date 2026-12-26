import { randomUUID } from 'node:crypto';

import { dayOf, momentOf } from '@minomarkt/shared/dates';
import { OrderState } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ORDERS_MODULE } from '../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../apps/medusa/src/modules/orders/service.ts';
import { PICKUP_MODULE } from '../../apps/medusa/src/modules/pickup/index.ts';
import type { PickupService } from '../../apps/medusa/src/modules/pickup/service.ts';
import { takeStep } from '../../apps/medusa/src/workflows/staff-orders/staff-steps.ts';
import { FlowTag } from '../flows.ts';
import { FORUM_CHAT, type PretendMessage } from './pretend/server.ts';
import {
    type InventedOrder,
    soon,
    STAFF,
    startTelegramShop,
    type TelegramShop,
} from './telegram-shop.ts';

const NOT_TICKED = '⬜';

let telegramShop: TelegramShop;

function cardOf({ number }: InventedOrder): PretendMessage {
    const [card] = telegramShop.cardsIn(FORUM_CHAT, number);
    if (!card) {
        throw new Error(`Order ${number} has no card`);
    }
    return card;
}

function messageNow({ id }: PretendMessage): PretendMessage {
    const message = telegramShop.telegram.messages.get(id);
    if (!message) {
        throw new Error('The message is gone');
    }
    return message;
}

function pressOn(find: () => PretendMessage, start: string): Promise<void> {
    return soon(() => telegramShop.press(STAFF.id, find(), start));
}

function expectState({ id }: InventedOrder, state: OrderState) {
    return soon(async () => {
        const [record] = await telegramShop.shop.scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderRecords({ order_id: id }, { take: 1 });
        expect(record?.state).toBe(state);
    });
}

async function makeReady({ id }: InventedOrder): Promise<void> {
    const steps = [
        [OrderState.Received, OrderState.Preparing],
        [OrderState.Preparing, OrderState.Ready],
    ] as const;
    for (const [seenState, to] of steps) {
        await takeStep(telegramShop.shop.scope, to, {
            actor: telegramShop.staff,
            channel: Channel.Dashboard,
            key: randomUUID(),
            orderId: id,
            seenState,
        });
    }
}

async function putInThePast({ id }: InventedOrder): Promise<void> {
    const pickup =
        telegramShop.shop.scope.resolve<PickupService>(PICKUP_MODULE);
    const [booking] = await pickup.listPickupBookings({ order_id: id });
    const day = dayOf(new Date());
    await pickup.updatePickupBookings({
        day,
        ends_at: momentOf(day, '00:01'),
        id: booking?.id ?? '',
        starts_at: momentOf(day, '00:00'),
    });
}

beforeAll(async () => {
    telegramShop = await startTelegramShop();
});

afterAll(() => telegramShop.stop());

describe(`the steps of an order in Telegram ${FlowTag.OrderSteps}`, () => {
    it('goes from new to picked up with the buttons of the card', async () => {
        const order = await telegramShop.order();
        const steps = [
            [OrderState.Received, OrderState.Preparing],
            [OrderState.Preparing, OrderState.Ready],
            [OrderState.Ready, OrderState.PickedUp],
        ] as const;
        for (const [from, to] of steps) {
            await pressOn(
                () => cardOf(order),
                `2:a:os:${order.number}.${from}.${to}`,
            );
            await expectState(order, to);
        }
    });

    it('moves an order by 15 minutes', async () => {
        const order = await telegramShop.order('19:00', '19:15');
        await pressOn(() => cardOf(order), `2:a:od:${order.number}.`);
        await soon(async () => {
            const [booking] = await telegramShop.shop.scope
                .resolve<PickupService>(PICKUP_MODULE)
                .listPickupBookings({ order_id: order.id });
            const day = booking?.day ?? dayOf(new Date());
            expect(booking?.starts_at).toEqual(momentOf(day, '19:15'));
        });
        await expectState(order, OrderState.Received);
    });

    it('says that nobody came, only after the pickup time', async () => {
        const order = await telegramShop.order();
        await makeReady(order);
        const button = `2:a:os:${order.number}.ready.not_picked_up`;
        const before = telegramShop.telegram.notices.length;
        await pressOn(() => cardOf(order), button);
        await soon(() =>
            expect(
                telegramShop.telegram.notices.length,
            ).toBeGreaterThan(before),
        );
        await expectState(order, OrderState.Ready);
        await putInThePast(order);
        await pressOn(() => cardOf(order), button);
        await expectState(order, OrderState.NotPickedUp);
    });

    it('cancels an order after a question', async () => {
        const order = await telegramShop.order();
        const screen = await telegramShop.say(
            STAFF.id,
            `/bestelling ${order.number}`,
        );
        const now = () => messageNow(screen);
        await pressOn(now, `2:s:mo:${order.number}`);
        await pressOn(now, `2:a:ox:${order.number}`);
        await soon(() =>
            expect(now().text).toContain(
                `Bestelling #${order.number} annuleren?`,
            ),
        );
        await expectState(order, OrderState.Received);
        await pressOn(now, '2:c:ox:');
        await expectState(order, OrderState.Cancelled);
    });

    it('hands over several orders at once after a question', async () => {
        const orders = [await telegramShop.order(), await telegramShop.order()];
        for (const order of orders) {
            await makeReady(order);
            await putInThePast(order);
        }
        const screen = await telegramShop.say(STAFF.id, '/opgehaald');
        const now = () => messageNow(screen);
        const tickOf = ({ number }: InventedOrder) =>
            now()
                .buttons.flat()
                .find(({ text }) => text.endsWith(` ${number}`));
        for (const order of orders) {
            await pressOn(now, tickOf(order)?.callback_data ?? 'no button');
            await soon(() => {
                expect(tickOf(order)).toBeDefined();
                expect(tickOf(order)?.text).not.toContain(NOT_TICKED);
            });
        }
        await pressOn(now, '2:a:pa:');
        await soon(() =>
            expect(now().text).toContain(
                'Heb je deze bestellingen meegegeven?',
            ),
        );
        for (const order of orders) {
            await expectState(order, OrderState.Ready);
        }
        await pressOn(now, '2:c:pa:');
        for (const order of orders) {
            await expectState(order, OrderState.PickedUp);
        }
    });
});
