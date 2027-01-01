import { type MailOrSmsKind, MESSAGES, renderMail } from '@minomarkt/emails';
import { textsIn } from '@minomarkt/emails/texts/index';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PEOPLE_MODULE } from '@minomarkt/medusa/src/modules/people/index';
import type { PeopleService } from '@minomarkt/medusa/src/modules/people/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { forgetSettings } from '@minomarkt/medusa/src/modules/system/settings/read';
import { openContent } from '@minomarkt/medusa/src/workflows/messages/saved-content';
import { sendReminders } from '@minomarkt/medusa/src/workflows/order-messages/send-reminders';
import { queuePaymentLink } from '@minomarkt/medusa/src/workflows/orders/queue-payment-link';
import { sendReviewRequest } from '@minomarkt/medusa/src/workflows/review-requests/send-review-requests';
import { sendStockAlerts } from '@minomarkt/medusa/src/workflows/stock-alerts/send-stock-alerts';
import { localizedPath } from '@minomarkt/shared/locale-path';
import { ShopMode } from '@minomarkt/shared/mode';
import { Locale } from '@minomarkt/shared/values/locale';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { makeDish } from '../cart/cart-shop.ts';
import { inputFor, newCart, place } from '../money/ordering.ts';
import { type StartedShop, startShop } from '../start.ts';
import { saveSender } from './sender.ts';

vi.hoisted(() => vi.stubEnv('NODE_ENV', 'production'));

const RECEIVER = 'anna@example.test';

let shop: StartedShop;
let system: SystemService;
let dishId: string;

async function orderIn(language: Locale): Promise<string> {
    const cartId = await newCart(shop.scope, dishId);
    const input = await inputFor(shop.scope, cartId, { language });
    return (await place(shop.scope, input)).orderId;
}

async function savedMail(kind: MailOrSmsKind, subject: string) {
    const [row] = await system.listMessages({ kind, subject });
    const { language, shop: details, values } = openContent(row?.values ?? '');
    return { details, language, values };
}

async function mailOf(kind: MailOrSmsKind, orderId: string) {
    const message = MESSAGES.find(kind);
    if (message.channel !== MessageChannel.Email) {
        throw new Error(`${kind} is not a mail`);
    }
    const saved = await savedMail(kind, `order:${orderId}`);
    const { details, language, values } = saved;
    const { html, text } = await renderMail(message, values, details, language);
    return { html, language, text };
}

beforeAll(async () => {
    shop = await startShop({
        mode: ShopMode.Test,
        settings: { TEST_RECEIVERS: RECEIVER },
    });
    system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
    await saveSender(system);
    await system.createSettings({
        content: { kinds: { [MessageKind.StockAlertConfirm]: true } },
        group: SettingGroup.Messages,
    });
    forgetSettings(SettingGroup.Messages);
    dishId = (await makeDish(shop.scope, 'Soep', 5.5)).productId;
});

afterAll(() => shop.stop());

it('keeps each queued message in its chosen language', async () => {
    const orderId = await orderIn(Locale.Dutch);
    const records = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
    const [record] = await records.listOrderRecords({ order_id: orderId });
    if (!record) {
        throw new Error('Missing invented order');
    }
    await records.updateOrderRecords({
        id: record.id,
        contact_language: Locale.Persian,
    });
    await queuePaymentLink(shop.scope).run({
        input: { attemptId: crypto.randomUUID(), isChange: true, orderId },
    });
    await records.updateOrderRecords({
        id: record.id,
        contact_language: Locale.Polish,
    });
    await sendReminders(shop.scope, { again: crypto.randomUUID(), orderId });
    const payment = await mailOf(MessageKind.PaymentLink, orderId);
    const reminder = await mailOf(MessageKind.OrderReminder, orderId);
    expect(payment.language).toBe(Locale.Persian);
    expect(payment.text).toContain(
        localizedPath('/afrekenen/betalen/', Locale.Persian),
    );
    expect(reminder.language).toBe(Locale.Polish);
    const { orders } = textsIn(Locale.Polish);
    expect(reminder.text).toContain(orders.reminder.text);
});

describe.each([Locale.Arabic, Locale.Polish])(
    'a mail that goes out later, for an order in %s',
    (language) => {
        const { orders, payments, review } = textsIn(language);

        it('reminds in that language', async () => {
            const orderId = await orderIn(language);
            await sendReminders(shop.scope, {
                again: crypto.randomUUID(),
                orderId,
            });
            const mail = await mailOf(MessageKind.OrderReminder, orderId);
            expect(mail.language).toBe(language);
            expect(mail.html).toContain(` lang="${language}"`);
            expect(mail.text).toContain(orders.reminder.text);
        });

        it('asks to pay in that language', async () => {
            const orderId = await orderIn(language);
            await queuePaymentLink(shop.scope).run({
                input: {
                    attemptId: crypto.randomUUID(),
                    isChange: true,
                    orderId,
                },
            });
            const mail = await mailOf(MessageKind.PaymentLink, orderId);
            expect(mail.language).toBe(language);
            expect(mail.text).toContain(payments.link.changed);
            expect(mail.text).toContain(
                localizedPath('/afrekenen/betalen/', language),
            );
        });

        it('asks for a review in that language', async () => {
            const orderId = await orderIn(language);
            const records = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
            const [record] = await records.listOrderRecords({
                order_id: orderId,
            });
            await records.updateOrderRecords({
                email_key: crypto.randomUUID(),
                id: record?.id ?? '',
                picked_up_at: new Date(),
                state: OrderState.PickedUp,
            });
            await sendReviewRequest(shop.scope, orderId);
            const mail = await mailOf(MessageKind.ReviewRequest, orderId);
            expect(mail.language).toBe(language);
            expect(mail.text).toContain(review.question);
            expect(mail.text).toContain(localizedPath('/afmelden/', language));
        });

        it('tells that a dish is back in that language', async () => {
            const { id } = await shop.scope
                .resolve<PeopleService>(PEOPLE_MODULE)
                .createStockAlerts({
                    confirmed_at: new Date(),
                    dish_id: dishId,
                    email: RECEIVER,
                    language,
                });
            await sendStockAlerts(shop.scope, [dishId]);
            const saved = await savedMail(
                MessageKind.StockAlertBack,
                `stock_alert:${id}`,
            );
            expect(saved.language).toBe(language);
        });
    },
);
