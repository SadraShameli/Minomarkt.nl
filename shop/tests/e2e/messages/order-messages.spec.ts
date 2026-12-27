import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { PaymentChoice } from '@minomarkt/infra/local/mollie/store';
import { FlowTag } from '@minomarkt/tests/flows';
import type { KeptMessage } from '../fixtures/messages.ts';
import { expect, test } from '../fixtures/shop.ts';
import { ONE_PROJECT } from '../menu/shop-data.ts';
import {
    DISH,
    Inbox,
    inventCustomer,
    orderInCash,
    orderOnline,
    StaffOrder,
} from './ordering.ts';

const PRIVATE_PAGE = /\/afrekenen\/order-received\/\d+\/\?key=/;

function textOf({ text }: KeptMessage): string {
    return text.replaceAll(/\s+/g, ' ');
}

function numberIn({ subject }: KeptMessage): string {
    const number = /#(\d+)/.exec(subject)?.[1];
    if (number === undefined) {
        throw new Error('The subject names no order.');
    }
    return number;
}

test.beforeEach(({}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'A message is the same for every browser, and orders fill the times',
    );
    test.setTimeout(420_000);
});

test('1.1 and 1.3 a paid order is followed until it is picked up', async ({
    messages,
    mollie,
    page,
    staffPage,
}) => {
    const customer = inventCustomer(true);
    const inbox = new Inbox(messages, customer);
    await orderOnline(page, mollie, customer, PaymentChoice.Paid);
    const confirmed = await inbox.oneMail(MessageKind.OrderConfirmed);
    expect(textOf(confirmed)).toContain('Bedankt voor je bestelling');
    expect(textOf(confirmed)).toContain(DISH.name);
    expect(confirmed.html).toMatch(PRIVATE_PAGE);
    expect(confirmed.html).not.toContain(encodeURIComponent('@example.test'));

    const number = numberIn(confirmed);
    const order = new StaffOrder(staffPage, number);
    await order.step(OrderState.Preparing);
    await order.step(OrderState.Ready);
    expect(textOf(await inbox.oneMail(MessageKind.OrderReady))).toContain(
        'je bestelling staat klaar om opgehaald te worden',
    );
    expect(textOf(await inbox.oneSms(MessageKind.OrderReadySms))).toContain(
        `Je bestelling ${number}`,
    );

    await order.step(OrderState.PickedUp);
    expect((await order.read()).state).toBe(OrderState.PickedUp);
    expect(await inbox.mails(MessageKind.OrderConfirmed)).toHaveLength(1);
    expect(await inbox.mails(MessageKind.OrderFinished)).toEqual([]);
    expect(await inbox.sms(MessageKind.OrderConfirmedSms)).toEqual([]);
});

test(
    '1.2 and 1.4 without an address everything comes by SMS',
    { tag: FlowTag.PayInTheShop },
    async ({ messages, page, staffPage }) => {
        const customer = inventCustomer(false);
        const inbox = new Inbox(messages, customer);
        const number = await orderInCash(page, customer);
        const confirmed = await inbox.oneSms(MessageKind.OrderConfirmedSms);
        expect(textOf(confirmed)).toContain(`Bestelling ${number}`);
        expect(confirmed.text).toMatch(PRIVATE_PAGE);

        const order = new StaffOrder(staffPage, number);
        const first = await order.delay();
        const second = await order.delay();
        expect(second).not.toBe(first);
        await expect
            .poll(
                async () => {
                    const sent = await inbox.sms(MessageKind.OrderDelayedSms);
                    return sent
                        .map(({ text }) => /afhaaltijd: (\d\d:\d\d)/.exec(text))
                        .map((found) => found?.[1])
                        .toSorted();
                },
                { timeout: 90_000 },
            )
            .toEqual([first, second].toSorted());

        await order.cancel();
        expect(
            textOf(await inbox.oneSms(MessageKind.OrderCancelledSms)),
        ).toContain(`Bestelling ${number}`);
    },
);

test('1.5 a cancelled order gives one mail about it and one about the money', async ({
    messages,
    mollie,
    page,
    staffPage,
}) => {
    const customer = inventCustomer(true);
    const inbox = new Inbox(messages, customer);
    await orderOnline(page, mollie, customer, PaymentChoice.Paid);
    const number = numberIn(await inbox.oneMail(MessageKind.OrderConfirmed));
    await new StaffOrder(staffPage, number).cancel();
    expect(textOf(await inbox.oneMail(MessageKind.OrderCancelled))).toContain(
        `Je bestelling ${number} is geannuleerd`,
    );
    expect(textOf(await inbox.oneMail(MessageKind.OrderRefunded))).toContain(
        'Je bestelling is terugbetaald',
    );
    expect(await inbox.mails(MessageKind.OrderPartRefunded)).toEqual([]);
    expect(await inbox.mails(MessageKind.OrderUnpaid)).toEqual([]);
});

test('1.6 an order that is never paid says that nothing was charged', async ({
    messages,
    mollie,
    page,
    staffPage,
}) => {
    const customer = inventCustomer(true);
    const inbox = new Inbox(messages, customer);
    await orderOnline(page, mollie, customer, PaymentChoice.Failed);
    const failed = await inbox.oneMail(MessageKind.PaymentFailed);
    expect(textOf(failed)).toContain('Probeer het opnieuw');
    await new StaffOrder(staffPage, numberIn(failed)).cancel();
    expect(textOf(await inbox.oneMail(MessageKind.OrderUnpaid))).toContain(
        'Er is niets afgeschreven',
    );
    for (const kind of [
        MessageKind.OrderCancelled,
        MessageKind.OrderConfirmed,
        MessageKind.OrderRefunded,
    ]) {
        expect(await inbox.mails(kind), kind).toEqual([]);
    }
});

test('a payment that Mollie reports twice is confirmed once', async ({
    messages,
    mollie,
    page,
}) => {
    const customer = inventCustomer(true);
    const inbox = new Inbox(messages, customer);
    await orderOnline(page, mollie, customer, PaymentChoice.Double);
    await inbox.oneMail(MessageKind.OrderConfirmed);
    expect(await inbox.mails(MessageKind.PaymentReturned)).toEqual([]);
});

test('a part that is refunded gives its own mail, per refund', async ({
    messages,
    mollie,
    ownerPage,
    page,
}) => {
    const customer = inventCustomer(true);
    const inbox = new Inbox(messages, customer);
    await orderOnline(page, mollie, customer, PaymentChoice.Paid);
    const number = numberIn(await inbox.oneMail(MessageKind.OrderConfirmed));
    const order = new StaffOrder(ownerPage, number);
    await order.refundAmount(100);
    expect(
        textOf(await inbox.oneMail(MessageKind.OrderPartRefunded)),
    ).toContain('Je bestelling is gedeeltelijk terugbetaald');
    await order.refundAmount(150);
    await expect
        .poll(
            async () =>
                (await inbox.mails(MessageKind.OrderPartRefunded)).length,
            { timeout: 90_000 },
        )
        .toBe(2);
    expect(await inbox.mails(MessageKind.OrderRefunded)).toEqual([]);
});
