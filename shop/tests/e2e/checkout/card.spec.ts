import type { Page } from '@playwright/test';

import { PaymentChoice } from '../../../infra/local/mollie/store.ts';
import { expect, test } from '../fixtures/shop.ts';
import { CheckoutPage, Way } from './checkout-page.ts';

const DISH = 'taart-honingraat';
const CARD_OF_MOLLIE = '4543474002249996';
const TYPED = [
    { field: 'Naam op de kaart', text: 'Verzonnen Naam' },
    { field: 'Kaartnummer', text: CARD_OF_MOLLIE },
    { field: 'Vervaldatum (MM / JJ)', text: '1235' },
    { field: 'CVC/CVV', text: '123' },
] as const;

function cardField(page: Page, name: string) {
    return page
        .getByRole('group', { name })
        .frameLocator('iframe')
        .locator('input')
        .first();
}

async function startWithCard(page: Page): Promise<CheckoutPage> {
    const checkout = new CheckoutPage(page);
    await checkout.start(DISH);
    test.skip(
        await checkout.ways.getByRole('radio', { name: Way.Card }).isDisabled(),
        'The pretend Mollie has no card fields.',
    );
    await checkout.fill(Way.Card);
    return checkout;
}

test('a card is typed in the fields of Mollie and never reaches us', async ({
    mollie,
    page,
}) => {
    const checkout = await startWithCard(page);
    const sentToUs: string[] = [];
    page.on('request', (request) => {
        if (!new URL(request.url()).hostname.endsWith('mollie.com')) {
            sentToUs.push(`${request.url()} ${request.postData() ?? ''}`);
        }
    });
    for (const { field, text } of TYPED) {
        await cardField(page, field).pressSequentially(text);
    }
    await checkout.submit.click();
    await mollie.answer(PaymentChoice.Paid);
    await checkout.received();
    await checkout.isReceived();
    expect(sentToUs.join('\n')).not.toContain(CARD_OF_MOLLIE);
});

test('a mistake in a card stops before the order', async ({ page }) => {
    const checkout = await startWithCard(page);
    await cardField(page, 'Kaartnummer').pressSequentially('1234');
    await checkout.submit.click();
    await expect(
        page.getByRole('group', { name: 'Kaartnummer' }),
    ).toHaveAccessibleDescription(/\S/);
    await expect(page).toHaveURL(/\/afrekenen\/$/);
    await expect(checkout.submit).toBeEnabled();
});
