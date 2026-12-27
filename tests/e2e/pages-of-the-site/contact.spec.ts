import type { Page } from '@playwright/test';
import { z } from 'zod';

import type { FoundPages } from '../fixtures/found-pages.ts';
import { expect, test } from '../fixtures/shop.ts';

const BLOCK = 'contact';

const Words = z
    .string()
    .nullish()
    .transform((text) => text ?? '');
const Contact = z.object({ phoneText: Words });

async function openContact(page: Page, pages: FoundPages) {
    const { address, blocks } = await pages.withBlock(BLOCK);
    await page.goto(address);
    return Contact.parse(blocks.find(({ blockType }) => blockType === BLOCK));
}

test('gives four ways to contact', async ({ page, pages }) => {
    const { phoneText } = await openContact(page, pages);
    const main = page.getByRole('main');
    await expect(
        main.getByRole('link', { name: /Stuur een appje/ }),
    ).toHaveAttribute('target', '_blank');
    await expect(main.getByRole('link', { name: /^Route / })).toHaveAttribute(
        'target',
        '_blank',
    );
    await expect(
        main.getByRole('link', { name: /^E-mail/ }).first(),
    ).toHaveAttribute('href', /^mailto:/);
    await expect(
        main.getByRole('link', { name: phoneText || 'Bel ons' }).first(),
    ).toHaveAttribute('href', /^tel:/);
});

test('has the WhatsApp link of the footer', async ({ page, pages }) => {
    await openContact(page, pages);
    const link = page
        .getByRole('main')
        .getByRole('link', { name: /Stuur een appje/ });
    const footer = page
        .getByRole('contentinfo')
        .getByRole('link', { exact: true, name: 'WhatsApp' })
        .first();
    await expect(link).toHaveAttribute(
        'href',
        (await footer.getAttribute('href')) ?? '',
    );
});

test('goes from the button to the form', async ({ page, pages }) => {
    await openContact(page, pages);
    const main = page.getByRole('main');
    await main.locator('a[href$="#bericht"]').first().click();
    await expect(main.locator('#bericht')).toBeInViewport();
});
