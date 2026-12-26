import { Notice } from '@minomarkt/emails/chat/texts';
import { amountText } from '@minomarkt/emails/lib/dutch';
import { ORDER_STATE_NAMES } from '@minomarkt/emails/lib/names';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { createMollieClient } from '@mollie/api-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { readRecord } from '../../apps/medusa/src/modules/orders/history.ts';
import { ORDERS_MODULE } from '../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../apps/medusa/src/modules/orders/service.ts';
import { STAFF_MODULE } from '../../apps/medusa/src/modules/staff/index.ts';
import type { StaffService } from '../../apps/medusa/src/modules/staff/service.ts';
import { FlowTag } from '../flows.ts';
import { PretendMollie } from '../money/mollie.ts';
import { saveMollieKey } from '../money/setup.ts';
import { MoneyShop, type TestDish } from '../money/shop.ts';
import { readMessages, readRefunds, readStates } from '../money/watch.ts';
import { FORUM_CHAT, type PretendMessage } from './pretend/server.ts';
import {
    OWNER,
    soon,
    STAFF,
    startTelegramShop,
    type TelegramShop,
} from './telegram-shop.ts';

const PRICE_CENTS = 1250;
const AMOUNT = amountText(PRICE_CENTS);

interface PaidOrder {
    readonly id: string;
    readonly mollieId: string;
    readonly number: string;
}

let mollie: PretendMollie;
let telegramShop: TelegramShop;
let money: MoneyShop<PretendMollie>;
let dish: TestDish;

const staffOf = () =>
    telegramShop.shop.scope.resolve<StaffService>(STAFF_MODULE);

async function paidOrder(): Promise<PaidOrder> {
    const { orderId: id } = await money.paidOrder({
        dishes: [{ dishId: dish.id }],
    });
    await soon(async () =>
        expect(await money.readState(id)).toBe(OrderState.Received),
    );
    const { visible_number: number } = await readRecord(
        money.scope.resolve<OrdersService>(ORDERS_MODULE),
        id,
    );
    const { mollie_id: mollieId } = await money.newestPayment(id);
    return { id, mollieId, number: String(number) };
}

function messageNow({ id }: PretendMessage): PretendMessage {
    const message = telegramShop.telegram.messages.get(id);
    if (!message) {
        throw new Error('The message is gone');
    }
    return message;
}

async function askToCancel({
    number,
}: PaidOrder): Promise<() => PretendMessage> {
    const { press, say } = telegramShop;
    const screen = await say(STAFF.id, `/bestelling ${number}`);
    const now = () => messageNow(screen);
    await soon(() => press(STAFF.id, now(), `2:s:mo:${number}`));
    await soon(() => press(STAFF.id, now(), `2:a:ox:${number}`));
    await soon(() =>
        expect(now().text).toContain(`Bestelling #${number} annuleren?`),
    );
    return now;
}

async function refundsAtMollie({ mollieId }: PaidOrder): Promise<number> {
    const client = createMollieClient({
        apiEndpoint: mollie.settings.MOLLIE_API_ENDPOINT,
        apiKey: mollie.key,
    });
    const refunds = await client.paymentRefunds.page({ paymentId: mollieId });
    return refunds.length;
}

async function expectUntouched(order: PaidOrder): Promise<void> {
    expect(await money.readState(order.id)).toBe(OrderState.Received);
    expect(await refundsAtMollie(order)).toBe(0);
    expect(await readRefunds(money, order.id)).toEqual([]);
}

beforeAll(async () => {
    mollie = await PretendMollie.start();
    telegramShop = await startTelegramShop(mollie.settings);
    await saveMollieKey(telegramShop.shop, mollie);
    money = new MoneyShop(telegramShop.shop, mollie);
    dish = await money.newDish({ priceCents: PRICE_CENTS });
});

afterAll(async () => {
    await telegramShop.stop();
    await mollie.stop();
});

describe(`cancelling a paid order in Telegram ${FlowTag.OrderSteps}`, () => {
    it('names the amount, pays it back once and tells everybody', async () => {
        const { cardsIn, press, telegram } = telegramShop;
        const order = await paidOrder();
        const now = await askToCancel(order);
        const question = now();
        const yes = question.buttons
            .flat()
            .find((button) => button.callback_data?.startsWith('2:c:ox:'));
        expect(question.text).toContain(AMOUNT);
        expect(yes?.text).toBe(`Annuleer en betaal ${AMOUNT} terug`);
        await expectUntouched(order);

        await Promise.all([
            press(STAFF.id, question, '2:c:ox:'),
            press(STAFF.id, question, '2:c:ox:'),
        ]);
        await soon(async () =>
            expect(await money.readState(order.id)).toBe(
                OrderState.Cancelled,
            ),
        );
        await soon(() =>
            expect(telegram.notices).toContainEqual({
                text: expect.stringContaining('al gebruikt'),
                userId: STAFF.id,
            }),
        );
        expect(messageNow(question).text).toContain(
            `Bestelling #${order.number} is geannuleerd.`,
        );
        expect(await refundsAtMollie(order)).toBe(1);
        expect(await readRefunds(money, order.id)).toMatchObject([
            { amount_cents: PRICE_CENTS },
        ]);
        const states = await readStates(money, order.id);
        expect(
            states.filter((state) => state === OrderState.Cancelled),
        ).toHaveLength(1);
        await soon(async () => {
            const cards = cardsIn(FORUM_CHAT, order.number);
            expect(cards.at(-1)?.text).toContain(
                ORDER_STATE_NAMES[OrderState.Cancelled],
            );
            expect(
                await readMessages(
                    money,
                    order.id,
                    MessageKind.OrderCancelled,
                ),
            ).toHaveLength(1);
        });

        const before = telegram.notices.length;
        const last = [...telegram.messages.values()].findLast(
            ({ chatId, from }) => chatId === String(STAFF.id) && from === null,
        );
        await telegram.act({
            action: 'tap',
            data: `2:a:ox:${order.number}:`,
            messageId: last?.id ?? 0,
            userId: STAFF.id,
        });
        await soon(() =>
            expect(telegram.notices.slice(before)).toContainEqual({
                text: expect.stringContaining('Dit was al gedaan.'),
                userId: STAFF.id,
            }),
        );
        expect(await refundsAtMollie(order)).toBe(1);
    });

    it('refuses the question of somebody else', async () => {
        const { press } = telegramShop;
        const order = await paidOrder();
        const question = (await askToCancel(order))();
        await press(OWNER.id, question, '2:c:ox:');
        await soon(() =>
            expect(messageNow(question).text).toContain(Notice.NotAllowed),
        );
        await expectUntouched(order);
        const refused = await staffOf().listActionLogs({
            action: StaffAction.OrderCancel,
            person: telegramShop.owner.staffId,
            result: ActionResult.Refused,
        });
        expect(refused).not.toEqual([]);
    });

    it('refuses a member of staff who was switched off', async () => {
        const { press, staff } = telegramShop;
        const order = await paidOrder();
        const question = (await askToCancel(order))();
        await staffOf().updateStaffMembers({ id: staff.staffId, on: false });
        try {
            await press(STAFF.id, question, '2:c:ox:');
            await soon(async () =>
                expect(
                    await staffOf().listActionLogs({
                        action: 'chat.message',
                        result: ActionResult.Refused,
                    }),
                ).not.toEqual([]),
            );
            await expectUntouched(order);
        } finally {
            await staffOf().updateStaffMembers({
                id: staff.staffId,
                on: true,
            });
        }
    });
});
