import { readMode, ShopMode } from '@minomarkt/shared/mode';
import { PaymentChoice } from '@minomarkt/tests/fakes/mollie/store';
import type { Page } from '@playwright/test';

import type { FoundMenu } from '../fixtures/found-menu.ts';
import { expect, test } from '../fixtures/shop.ts';
import { CheckoutPage, Way } from './checkout-page.ts';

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

async function startWithCard(
    page: Page,
    menu: FoundMenu,
): Promise<CheckoutPage> {
    const checkout = new CheckoutPage(page);
    await checkout.start(await menu.dish());
    test.skip(
        readMode() === ShopMode.Local,
        'The pretend Mollie has no card fields.',
    );
    await expect(
        checkout.ways.getByRole('radio', { name: Way.Card }),
    ).toBeEnabled();
    await checkout.fill(Way.Card);
    return checkout;
}

test('a card is typed in the fields of Mollie and never reaches us', async ({
    menu,
    mollie,
    page,
}) => {
    const checkout = await startWithCard(page, menu);
    const sentToUs: string[] = [];
    page.on('request', (request) => {
        if (!new URL(request.url()).hostname.endsWith('mollie.com')) {
            sentToUs.push(`${request.url()} ${request.postData() ?? ''}`);
        }
    });
    for (const { field, text } of TYPED) {
        const input = cardField(page, field);
        await input.fill(text);
        await expect
            .poll(async () =>
                (await input.inputValue()).replaceAll(/[^a-zA-Z0-9]/g, ''),
            )
            .toBe(text.replaceAll(' ', ''));
    }
    await checkout.submit.click();
    await mollie.answer(PaymentChoice.Paid);
    await checkout.received();
    await checkout.isReceived();
    expect(sentToUs.join('\n')).not.toContain(CARD_OF_MOLLIE);
});

test('a mistake in a card stops before the order', async ({ menu, page }) => {
    const checkout = await startWithCard(page, menu);
    await cardField(page, 'Kaartnummer').pressSequentially('1234');
    await checkout.submit.click();
    await expect(
        page.getByRole('group', { name: 'Kaartnummer' }),
    ).toHaveAccessibleDescription(/\S/);
    await expect(page).toHaveURL(/\/afrekenen\/$/);
    await expect(checkout.submit).toBeEnabled();
});
