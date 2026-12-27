import { FlowTag } from '@minomarkt/tests/flows';
import type { Page } from '@playwright/test';

import { OrderSteps } from '../menu/order-steps.ts';
import { expect, sitePage, test } from '../pages/catalogue.ts';
import { CheckoutPage } from './checkout-page.ts';

const LONGEST_MS = 240_000;
const ANSWER_WITHIN_MS = 60_000;

async function fillCheckout(
    page: Page,
    address: string,
): Promise<CheckoutPage> {
    const steps = new OrderSteps(page);
    await page.goto(address);
    await steps.orderButton().click();
    await steps.cartHolds(1);
    const checkout = new CheckoutPage(page);
    await checkout.open();
    await checkout.fill();
    await checkout.note.fill('Laatste portie');
    return checkout;
}

function isReceived({ page }: CheckoutPage): boolean {
    return page.url().includes('/order-received/');
}

test(
    'two customers want the last portion and one gets it',
    { tag: FlowTag.LastPlace },
    async ({ make, newVisitor, onSite, page }) => {
        test.setTimeout(LONGEST_MS);
        const dish = await make.dish();
        await make.stock(dish.id, { number: 1 });
        const visitor = await onSite(sitePage(dish));
        await visitor.canBeOrdered(true);
        const both = [
            await fillCheckout(page, sitePage(dish)),
            await fillCheckout(await newVisitor(), sitePage(dish)),
        ];
        await Promise.all(both.map(({ submit }) => submit.click()));

        const soldOut = `${dish.name} is niet op voorraad.`;
        const isRefused = async (checkout: CheckoutPage): Promise<boolean> =>
            (await checkout.page.getByText(soldOut).count()) > 0;
        await expect
            .poll(
                async () => [
                    both.filter((one) => isReceived(one)).length,
                    (await Promise.all(both.map(isRefused))).filter(Boolean)
                        .length,
                ],
                { timeout: ANSWER_WITHIN_MS },
            )
            .toEqual([1, 1]);
        const other = both.find((one) => !isReceived(one));
        await expect(other?.note ?? page.locator('main')).toHaveValue(
            'Laatste portie',
        );
        await visitor.canBeOrdered(false);
        expect((await make.readDish(dish.id)).stock.number).toBe(1);
        await make.stock(dish.id, { number: null });
    },
);
