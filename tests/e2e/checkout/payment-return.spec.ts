import { readMode, ShopMode } from '@minomarkt/shared/mode';
import { WayToPay } from '@minomarkt/shared/values/order';
import { PaymentChoice } from '@minomarkt/tests/fakes/mollie/store';
import { z } from 'zod';

import { inDatabase } from '../access/own-staff.ts';
import { MolliePage } from '../fixtures/mollie.ts';
import { readSetting } from '../fixtures/settings.ts';
import { expect, test } from '../fixtures/shop.ts';
import { OrderSteps } from '../menu/order-steps.ts';
import { CheckoutPage, Way } from './checkout-page.ts';
import { OrderPage, OrderTitle } from './order-page.ts';

const Booking = z.object({
    attempts: z.int(),
    booked: z.int(),
    confirmations: z.int(),
    paid: z.int(),
    sales: z.int(),
    total: z.int(),
    transaction: z.string().nullable(),
});

async function booking(number: string) {
    const [row] = await inDatabase(
        (sql) => sql<unknown[]>`
            select count(p.id)::int as attempts,
                count(p.id) filter (where p.outcome = 'booked')::int as booked,
                max(p.mollie_id) as transaction,
                coalesce(sum(p.amount_cents) filter (
                    where p.outcome = 'booked'
                ), 0)::int as paid,
                (select count(*)::int from message m
                 where m.subject = 'order:' || r.order_id
                 and m.kind = 'order_new' and m.channel = 'dashboard'
                ) as confirmations,
                (select count(distinct source_id)::int from amount_row
                 where order_id = r.order_id and kind = 'sale') as sales,
                (select coalesce(sum(net_cents), 0)::int from amount_row
                 where order_id = r.order_id and kind = 'sale') as total
            from order_record r
            left join mollie_payment p on p.order_id = r.order_id
            where r.visible_number = ${Number(number)}
            group by r.order_id
        `,
    );
    return Booking.parse(row);
}

async function callbacks(transaction: string): Promise<number> {
    const [row] = await inDatabase(
        (sql) => sql<unknown[]>`
            select count(*)::int as handled from mollie_message
            where mollie_id = ${transaction} and handled_at is not null
        `,
    );
    return z.object({ handled: z.int() }).parse(row).handled;
}

async function expectBookedOnce(number: string): Promise<void> {
    await expect
        .poll(async () => {
            const { paid, total, transaction, ...counts } =
                await booking(number);
            return {
                ...counts,
                correct: paid > 0 && paid === total && transaction !== null,
            };
        })
        .toEqual({
            attempts: 1,
            booked: 1,
            confirmations: 1,
            correct: true,
            sales: 1,
        });
}

test('the built shop receives the return and refresh books once', async ({
    menu,
    mollie,
    page,
}) => {
    const checkout = new CheckoutPage(page);
    await checkout.order(await menu.dish());
    await page.goto('/afrekenen/?utm_source=example&tag=a&tag=b#payment');
    await checkout.fill(Way.Ideal);
    await checkout.submit.click();
    await mollie.answer(PaymentChoice.Paid);
    const number = await checkout.received();
    await checkout.isReceived();
    const back = new URL(page.url());
    expect(back.origin).toBe(readSetting('SITE_ADDRESS'));
    expect(back.searchParams.has('utm_source')).toBe(false);
    expect(back.searchParams.has('tag')).toBe(false);
    await page.reload();
    await checkout.isReceived();
    await expect(page.getByRole('main')).toContainText(`#${number}`);
    await expect.poll(() => new OrderSteps(page).count()).toBe(0);
    await expectBookedOnce(number);
});

test('a failed authorization returns to the same unpaid order', async ({
    menu,
    mollie,
    page,
}) => {
    const checkout = new CheckoutPage(page);
    await checkout.start(await menu.dish());
    await checkout.fill(Way.Ideal);
    await checkout.submit.click();
    await mollie.answer(PaymentChoice.Failed);
    const number = await checkout.received();
    const order = new OrderPage(page);
    await order.says(OrderTitle.Failed);
    await page.reload();
    await order.says(OrderTitle.Failed);
    await expect(order.main).toContainText(`#${number}`);
    expect(await booking(number)).toMatchObject({
        attempts: 1,
        booked: 0,
        confirmations: 0,
        sales: 0,
    });
});

test('cash checkout can recover on the same form without resubmitting', async ({
    menu,
    page,
}) => {
    const checkout = new CheckoutPage(page);
    await checkout.start(await menu.dish());
    await checkout.fill(Way.Cash);
    const matches = (url: URL) =>
        url.pathname.startsWith('/afrekenen/bestelling-ontvangen/');
    await page.route(matches, (route) => route.fulfill({ status: 204 }));
    const stopped = page.waitForResponse(
        (response) =>
            matches(new URL(response.url())) && response.status() === 204,
    );
    await checkout.submit.click();
    const response = await stopped;
    const recover = page.getByRole('link', {
        name: 'Betalen opent niet? Bekijk je bestelling',
    });
    await expect(recover).toBeVisible();
    await page.unroute(matches);
    await recover.click();
    const number = await checkout.received();
    expect(new URL(response.url()).pathname).toContain(`/${number}/`);
    await checkout.isReceived();
    expect(await booking(number)).toMatchObject({ attempts: 0, booked: 0 });
});

test('silent navigation failure leaves recovery on the original form', async ({
    menu,
    page,
}) => {
    test.skip(
        readMode() !== ShopMode.Local,
        'Only the simulator can return an empty bank document on demand.',
    );
    const checkout = new CheckoutPage(page);
    await checkout.start(await menu.dish());
    await checkout.fill(Way.Ideal);
    const simulator = new URL(readSetting('MOLLIE_API_ENDPOINT'));
    const matches = (url: URL) =>
        url.origin === simulator.origin && url.pathname.startsWith('/pay/');
    await page.route(matches, (route) => route.fulfill({ status: 204 }));
    const stopped = page.waitForResponse(
        (response) =>
            matches(new URL(response.url())) && response.status() === 204,
    );
    await checkout.submit.click();
    await stopped;
    const recover = page.getByRole('link', {
        name: 'Betalen opent niet? Bekijk je bestelling',
    });
    await expect(recover).toBeVisible();
    await page.unroute(matches);
    await recover.click();
    const number = await checkout.received();
    const order = new OrderPage(page);
    await order.says(OrderTitle.Open);
    expect(await booking(number)).toMatchObject({ attempts: 1, booked: 0 });
    await order.link('Verder met betalen').click();
    await new MolliePage(page).answer(PaymentChoice.Paid);
    await order.says(OrderTitle.Placed);
    await expectBookedOnce(number);
});

test('a dropped bank navigation can resume in a fresh browser', async ({
    newVisitor,
    page,
    store,
}) => {
    const placed = await store.order(WayToPay.Online);
    const link = placed.payAddress;
    if (!link) {
        throw new Error('Missing bank link');
    }
    const original = new OrderPage(page);
    await original.open(placed);
    await original.says(OrderTitle.Open);
    const before = await booking(placed.number);
    await page.route(link, (route) => route.abort('connectionreset'));
    const failure = page.waitForEvent('requestfailed', {
        predicate: (request) => request.url() === link,
    });
    await original.link('Verder met betalen').click({ noWaitAfter: true });
    await failure;
    await page.close();
    expect(await booking(placed.number)).toEqual(before);

    const reopened = await newVisitor();
    const order = new OrderPage(reopened);
    const url = new URL(placed.address, readSetting('SITE_ADDRESS'));
    await reopened.goto(url.href);
    await order.says(OrderTitle.Open);
    await order.link('Verder met betalen').click();
    await new MolliePage(reopened).answer(PaymentChoice.Paid);
    await order.says(OrderTitle.Placed);
    await expectBookedOnce(placed.number);
    expect(
        (await booking(placed.number)).transaction === before.transaction,
    ).toBe(true);
});

test('losing the authorization request never marks the order paid', async ({
    page,
    store,
}) => {
    test.skip(
        readMode() !== ShopMode.Local,
        'Only the simulator exposes the bank authorization request.',
    );
    const placed = await store.order(WayToPay.Online);
    const link = placed.payAddress;
    if (!link) {
        throw new Error('Missing simulator link');
    }
    await page.goto(link);
    const before = await booking(placed.number);
    await page.route(link, (route) =>
        route.request().method() === 'POST'
            ? route.abort('connectionreset')
            : route.fallback(),
    );
    const failed = page.waitForEvent('requestfailed', {
        predicate: (req) => req.url() === link && req.method() === 'POST',
    });
    const bank = new MolliePage(page);
    const ended = page.waitForEvent('framenavigated', {
        predicate: (frame) => frame === page.mainFrame(),
    });
    await bank.choose(PaymentChoice.Paid);
    await Promise.all([failed, ended]);
    const order = new OrderPage(page);
    await order.open(placed);
    await order.says(OrderTitle.Open);
    expect(await booking(placed.number)).toEqual(before);
    await page.unroute(link);
    await order.link('Verder met betalen').click();
    await bank.answer(PaymentChoice.Paid);
    await order.says(OrderTitle.Placed);
    await expectBookedOnce(placed.number);
});

test('an offline order recovers after duplicate callbacks', async ({
    context,
    newVisitor,
    page,
    request,
    store,
}) => {
    const placed = await store.order(WayToPay.Online);
    const order = new OrderPage(page);
    await order.open(placed);
    await order.says(OrderTitle.Open);
    const { transaction } = await booking(placed.number);
    if (!transaction || !placed.payAddress) {
        throw new Error('No payment to authorize');
    }
    await context.setOffline(true);
    try {
        if (readMode() === ShopMode.Local) {
            const simulator = new URL(readSetting('MOLLIE_API_ENDPOINT'));
            expect(new URL(placed.payAddress).origin).toBe(simulator.origin);
            const answer = await request.post(placed.payAddress, {
                form: { choice: PaymentChoice.Paid },
                maxRedirects: 0,
            });
            expect(answer.status()).toBeGreaterThanOrEqual(300);
            expect(answer.status()).toBeLessThan(400);
        } else {
            const bank = await newVisitor();
            await bank.goto(placed.payAddress);
            await new MolliePage(bank).interruptReturn(
                PaymentChoice.Paid,
                readSetting('SITE_ADDRESS'),
            );
        }
        const before = await callbacks(transaction);
        for (const _delivery of [1, 2]) {
            const response = await request.post('/api/webhooks/mollie', {
                form: { id: transaction },
            });
            expect(response.ok()).toBe(true);
        }
        await expect
            .poll(() => callbacks(transaction), {
                timeout: 30_000,
            })
            .toBeGreaterThanOrEqual(before + 2);
        await expectBookedOnce(placed.number);
    } finally {
        await context.setOffline(false);
    }
    await order.says(OrderTitle.Placed);
    await page.reload();
    await order.says(OrderTitle.Placed);
    await expectBookedOnce(placed.number);
});
