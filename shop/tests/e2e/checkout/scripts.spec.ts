import type { Page } from '@playwright/test';

import { expect, Outside, test } from '../measuring/measuring-test.ts';
import { CheckoutPage, Way } from './checkout-page.ts';

const DISH = 'taart-honingraat';
const INVENTED = 'https://verzonnen.example.test/script.js';
const REFUSED = /Content Security Policy/i;

function listenForRefusals(page: Page): string[] {
    const refused: string[] = [];
    page.on('console', (message) => {
        if (REFUSED.test(message.text())) {
            refused.push(message.text());
        }
    });
    return refused;
}

test('the checkout refuses none of its own scripts and tags', async ({
    page,
    services,
}) => {
    const refused = listenForRefusals(page);
    const checkout = new CheckoutPage(page);
    await checkout.start(DISH);
    const card = checkout.ways.getByRole('radio', { name: Way.Card });
    if (await card.isEnabled()) {
        await checkout.choose(Way.Card);
        await expect(
            page.locator('iframe[src^="https://js.mollie.com"]').first(),
        ).toBeAttached();
    }
    await checkout.fill(Way.Cash);
    await expect
        .poll(() => services.countOf(Outside.TagManager))
        .toBeGreaterThan(0);
    expect(refused).toEqual([]);
});

test('the checkout refuses a script of somebody else', async ({ page }) => {
    const refused = listenForRefusals(page);
    await page.goto('/afrekenen/');
    await page.evaluate((address) => {
        const script = document.createElement('script');
        script.src = address;
        document.head.append(script);
    }, INVENTED);
    await expect.poll(() => refused.join('\n')).toContain(INVENTED);
});
