import { expect, test } from '../fixtures/shop.ts';

test('gives four ways to contact', async ({ page }) => {
    await page.goto('/contact/');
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
        main.getByRole('link', { name: /^Even bellen/ }),
    ).toHaveAttribute('href', /^tel:/);
});

test('has the WhatsApp link of the footer', async ({ page }) => {
    await page.goto('/contact/');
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

test('goes from the button to the form', async ({ page }) => {
    await page.goto('/contact/');
    const main = page.getByRole('main');
    await main.getByRole('link', { name: 'Stuur een bericht' }).click();
    await expect(
        main.getByRole('heading', { level: 2, name: 'Stuur een bericht' }),
    ).toBeInViewport();
});
