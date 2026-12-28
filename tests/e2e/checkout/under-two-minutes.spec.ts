import type { Locator } from '@playwright/test';

import { expect, test } from '../fixtures/shop.ts';
import { OrderSteps } from '../menu/order-steps.ts';
import { categoryPage } from '../menu/shop-data.ts';
import { CheckoutPage, Way } from './checkout-page.ts';

const PHONE_WIDTH = 801;
const LETTER_MS = 80;
const THINKING_MS = 1000;
const LONGEST_MS = 120_000;

test('from the menu to the order at the pace of a person', async ({
    menu,
    page,
    viewport,
}) => {
    test.skip((viewport?.width ?? 0) >= PHONE_WIDTH, 'This is about a phone.');
    test.setTimeout(2 * LONGEST_MS);
    let choices = 0;
    const choose = async (part: Locator): Promise<void> => {
        choices += 1;
        await part.click();
    };
    const type = async (field: Locator, text: string): Promise<void> => {
        await choose(field);
        await field.pressSequentially(text, { delay: LETTER_MS });
    };
    const steps = new OrderSteps(page);
    const checkout = new CheckoutPage(page);

    const dish = await menu.dish();
    const { categories } = await menu.read();
    const category = categories.find(({ id }) => dish.categoryIds.includes(id));
    await page.goto(category ? categoryPage(category) : '/producten/');
    const startedAt = Date.now();
    await choose(page.getByRole('button', { name: `${dish.name} bestellen` }));
    await steps.cartHolds(1);
    choices += 1;
    await page.goto('/winkelmandje/');
    await choose(
        page
            .getByRole('link', { name: 'Naar afrekenen' })
            .filter({ visible: true })
            .first(),
    );
    await type(checkout.firstName, 'Noor');
    await type(checkout.phone, '0612345678');
    await choose(checkout.ways.getByRole('radio', { name: Way.Cash }));
    await choose(checkout.box);
    await choose(checkout.submit);
    await checkout.received();
    await checkout.isReceived();
    const thinking = choices * THINKING_MS;
    expect(Date.now() - startedAt + thinking).toBeLessThan(LONGEST_MS);
});
