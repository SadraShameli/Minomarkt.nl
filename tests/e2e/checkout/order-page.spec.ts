import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import { PaymentChoice } from '@minomarkt/tests/fakes/mollie/store';
import type { Request } from '@playwright/test';

import { inDatabase } from '../access/own-staff.ts';
import { expect, test } from '../fixtures/shop.ts';
import { openStore, type Store } from '../fixtures/store.ts';
import { chooseBefore, EVERYTHING } from '../measuring/visit.ts';
import { OrderSteps } from '../menu/order-steps.ts';
import { StaffOrder } from '../messages/ordering.ts';
import { OrderPage, OrderTitle } from './order-page.ts';

const SEEN_WITHIN = 40_000;
const REFUND_CENTS = 100;
const NARROW = [
    { height: 568, width: 320 },
    { height: 568, width: 280 },
];

let store: Store;

function keyOf(address: string): string {
    return (
        new URL(address, 'https://shop.example.test').searchParams.get(
            'code',
        ) ?? ''
    );
}

test.beforeEach(async ({ playwright }) => {
    store = await openStore(playwright);
});

test.afterEach(async () => {
    await store.close();
});

test(
    'the link of a message shows the order in its present state',
    {
        annotation: {
            description: '4.5: order-possibilities.test.ts, without the switch',
            type: 'scenario in a unit test',
        },
    },
    async ({ page }) => {
        const placed = await store.order(WayToPay.Cash);
        const order = new OrderPage(page);
        await order.open(placed);
        await order.says(OrderTitle.Placed);
        await expect(order.main).toContainText(`#${placed.number}`);
        await expect(
            page.getByRole('list', { name: 'Status van je bestelling' }),
        ).toBeVisible();
        await expect(page.locator('meta[name=robots]').first()).toHaveAttribute(
            'content',
            /noindex/,
        );
    },
);

test('a wrong key looks the same as an order that does not exist', async ({
    page,
}) => {
    const { number } = await store.order(WayToPay.Cash);
    const order = new OrderPage(page);
    const seen: string[] = [];
    for (const place of [`${number}/`, `${number}/?code=verkeerd`, '999999/']) {
        await order.open({
            address: `/afrekenen/bestelling-ontvangen/${place}`,
        });
        await order.says(OrderTitle.Hidden);
        seen.push(await order.main.innerText());
    }
    expect(new Set(seen).size).toBe(1);
});

test('an open page shows that the order is ready, and reads it once', async ({
    ownerPage,
    page,
}) => {
    test.setTimeout(120_000);
    const placed = await store.order(WayToPay.Cash);
    const order = new OrderPage(page);
    const staff = new StaffOrder(ownerPage, placed.number);
    await order.open(placed);
    await expect(order.news).toHaveText('');
    await staff.step(OrderState.Preparing);
    await staff.step(OrderState.Ready);
    await order.says(OrderTitle.Ready, SEEN_WITHIN);
    await expect(order.news).toHaveText(/^Klaar voor afhalen\./);
});

test('a part that was refunded stands next to the total', async ({
    mollie,
    ownerPage,
    page,
}) => {
    const placed = await store.order(WayToPay.Online);
    await page.goto(placed.payAddress ?? '');
    await mollie.answer(PaymentChoice.Paid);
    const order = new OrderPage(page);
    await order.says(OrderTitle.Placed);
    await new StaffOrder(ownerPage, placed.number).refundAmount(REFUND_CENTS);
    await order.open(placed);
    await expect(order.main).toContainText(
        /Terugbeta(?:ald|ling onderweg)\s*€1,00/,
    );
    await order.says(OrderTitle.Placed);
});

test('the key goes to nobody, also after a yes to everything', async ({
    context,
    page,
}) => {
    await chooseBefore(context, EVERYTHING);
    const placed = await store.order(WayToPay.Cash);
    const key = keyOf(placed.address);
    const others: Request[] = [];
    page.on('request', (request) => {
        const { pathname } = new URL(request.url());
        if (!pathname.includes(`/bestelling-ontvangen/${placed.number}/`)) {
            others.push(request);
        }
    });
    const order = new OrderPage(page);
    await order.open(placed);
    await order.says(OrderTitle.Placed);
    await page.waitForLoadState('networkidle');
    await order.link('Contact').click();
    await page.waitForURL('**/contact/');
    expect(others.length).toBeGreaterThan(0);
    for (const request of others) {
        const { referer = '' } = await request.allHeaders();
        expect(`${request.url()} ${referer}`).not.toContain(key);
    }
});

test('a tagged bank return survives refresh without losing the order', async ({
    page,
}) => {
    const placed = await store.order(WayToPay.Online);
    const order = new OrderPage(page);
    const extra = 'tag=one&tag=two&utm_source=example&id=a%2Bb&token=other';
    await order.open({ address: `${placed.address}&${extra}#details` });
    await order.says(OrderTitle.Open);
    await page.reload();
    await order.says(OrderTitle.Open);
    await expect(order.main).toContainText(`#${placed.number}`);
});

test('the order stays without the key in the address', async ({ page }) => {
    const placed = await store.order(WayToPay.Online);
    const key = keyOf(placed.address);
    const order = new OrderPage(page);
    await order.open(placed);
    await order.says(OrderTitle.Open);
    const takeKeyOut = () =>
        page.evaluate((kept) => {
            window.history.replaceState(
                { minoOrderKey: kept },
                '',
                window.location.pathname,
            );
        }, key);
    await takeKeyOut();
    expect(page.url()).not.toContain(key);
    await page.reload();
    await order.says(OrderTitle.Open);

    await takeKeyOut();
    await order.cancel();
    await order.says(OrderTitle.Cancelled);
});

test('a customer who says no does not cancel', async ({ page }) => {
    const placed = await store.order(WayToPay.Online);
    const order = new OrderPage(page);
    await order.open(placed);
    await order.button('Bestelling annuleren').click();
    await page
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Terug' })
        .click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await page.reload();
    await order.says(OrderTitle.Open);
});

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('the order can be read and its links work', async ({ page }) => {
        const placed = await store.order(WayToPay.Cash);
        const order = new OrderPage(page);
        await order.open(placed);
        await order.says(OrderTitle.Placed);
        await expect(order.main).toContainText('Totaal');
        await expect(order.button('Opnieuw bestellen')).toBeHidden();
        await order.link('Nu online betalen').click();
        await expect(page.getByRole('main')).toContainText(
            'Voor betalen heeft deze pagina JavaScript nodig.',
        );
    });

    test('an unpaid order is cancelled after a question', async ({ page }) => {
        const order = new OrderPage(page);
        await order.open(await store.order(WayToPay.Online));
        await order.says(OrderTitle.Open);
        const question = order.main.getByText('je afhaalmoment komt vrij');
        await expect(question).toBeHidden();
        await order.main
            .locator('summary', { hasText: 'Bestelling annuleren' })
            .click();
        await expect(question).toBeVisible();
        await order.button('Bestelling annuleren').click();
        await order.says(OrderTitle.Cancelled);
    });

    test('a refusal stands next to the button', async ({ page }) => {
        const placed = await store.order(WayToPay.Online);
        await inDatabase(
            (sql) => sql`
                update "mollie_payment"
                set "state" = 'pending', "mollie_id" = null
                where "order_id" = ${placed.orderId}
            `,
        );
        const order = new OrderPage(page);
        await order.open(placed);
        await order.button('Bestelling wijzigen').click();
        await expect(order.main.getByRole('alert')).toHaveText(
            'Je betaling wordt nog gecontroleerd. Wacht even, of annuleer eerst.',
        );
        await expect(order.button('Bestelling wijzigen')).toBeVisible();
    });

    test('an unpaid order is changed in the cart', async ({ page }) => {
        const placed = await store.order(WayToPay.Online);
        const order = new OrderPage(page);
        await order.open(placed);
        await order.button('Bestelling wijzigen').click();
        await page.waitForURL('**/winkelmandje/');
        await expect(page.locator('body')).toContainText(
            'Je vorige bestelling is geannuleerd.',
        );
        await expect.poll(() => new OrderSteps(page).count()).toBe(1);
        await order.open(placed);
        await order.says(OrderTitle.Cancelled);
    });
});

for (const viewport of NARROW) {
    test.describe(`${viewport.width} pixels wide`, () => {
        test.use({ viewport });

        test('both pages fit, and every part has a name', async ({ page }) => {
            const placed = await store.order(WayToPay.Online);
            const order = new OrderPage(page);
            await order.open(placed);
            await order.says(OrderTitle.Open);
            await order.fitsOnScreen();
            await order.namesEverything();
            await order.open({
                address: placed.address.replace(
                    'bestelling-ontvangen',
                    'betalen',
                ),
            });
            await expect(order.payButton).toBeVisible();
            await order.fitsOnScreen();
            await order.namesEverything();
        });
    });
}
