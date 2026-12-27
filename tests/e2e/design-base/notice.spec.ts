import { expect, type Locator, type Page, test } from '@playwright/test';

const QUESTION = 'Afmelden voor beoordelingsverzoeken';
const ANSWER = 'Je bent afgemeld';

function noticesOf(page: Page): Locator {
    return page.getByRole('region', { exact: true, name: 'Berichtpagina' });
}

function signWith(page: Page, control: string): Locator {
    return noticesOf(page)
        .locator('[data-slot="notice-sign"]')
        .filter({
            has: page.getByRole('button', { exact: true, name: control }),
        });
}

async function answerOf(page: Page): Promise<Locator> {
    await signWith(page, 'Afmelden')
        .getByRole('button', { name: 'Afmelden' })
        .click();

    return noticesOf(page)
        .locator('[data-slot="notice-sign"]')
        .filter({ has: page.getByRole('heading', { name: ANSWER }) });
}

test.beforeEach(async ({ page }) => {
    await page.goto('/onderdelen/');
});

test('the answer is read out', async ({ page }) => {
    const sign = await answerOf(page);
    const title = sign.getByRole('heading', { name: ANSWER });
    await expect(title).toBeFocused();
    await expect(title).toHaveAccessibleDescription(
        /We sturen je geen beoordelingsverzoeken/,
    );
});

test('the hidden side cannot be reached', async ({ page }) => {
    const sign = await answerOf(page);
    await expect(sign.getByText(QUESTION)).toHaveCount(1);
    await expect(sign.getByRole('heading')).toHaveCount(1);
    await expect(sign.getByRole('button')).toHaveCount(0);
    await page.keyboard.press('Tab');
    await expect(
        sign.getByRole('link', { name: 'Terug naar de homepagina' }),
    ).toBeFocused();
});

test('a refusal leads to the field and its error', async ({ page }) => {
    const sign = signWith(page, 'Pagina openen');
    await sign.getByRole('button', { name: 'Pagina openen' }).click();
    const field = sign.getByLabel('Wachtwoord');
    await expect(field).toBeFocused();
    await expect(field).toHaveAccessibleDescription(
        /Dit wachtwoord klopt niet/,
    );
});

test('the other pages stand below the sign', async ({ page }) => {
    for (const name of ['Menu', 'Onze winkel', 'Contact']) {
        await expect(
            noticesOf(page).getByRole('link', { exact: true, name }).first(),
        ).toBeVisible();
    }
});
