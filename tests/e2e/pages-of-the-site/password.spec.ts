import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures/shop.ts';

const ADDRESS = '/besloten/';
const PASSWORD = 'proefwoord';
const SECRET = 'Je kent het proefwoord';
const TRIES = 10;

async function send(page: Page, password: string): Promise<void> {
    await page.getByLabel('Wachtwoord').fill(password);
    const answer = page.waitForResponse(
        (response) => response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Pagina openen' }).click();
    await answer;
}

function collectAnswers(page: Page): Promise<string>[] {
    const answers: Promise<string>[] = [];
    page.on('response', (response) => {
        if (new URL(response.url()).pathname === ADDRESS) {
            answers.push(response.text().catch(() => ''));
        }
    });
    return answers;
}

test('refuses a wrong word and gives nothing away', async ({ page }) => {
    const answers = collectAnswers(page);
    await page.goto(ADDRESS);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Deze pagina is beveiligd',
    );

    await send(page, 'verkeerd');
    await expect(page.getByRole('alert')).toContainText(
        /Dit wachtwoord klopt niet\.\s+Probeer het opnieuw\./,
    );
    const field = page.getByLabel('Wachtwoord');
    await expect(field).toBeFocused();
    await expect(field).toHaveAccessibleDescription(
        /Dit wachtwoord klopt niet/,
    );
    await expect(field).toBeInViewport({ ratio: 1 });
    const isBelowHeader = await field.evaluate(
        (element) =>
            element.getBoundingClientRect().top >=
            (document
                .querySelector('header:not(main header)')
                ?.getBoundingClientRect().bottom ?? 0),
    );
    expect(isBelowHeader).toBe(true);

    const texts = await Promise.all(answers);
    expect(texts.length).toBeGreaterThan(1);
    for (const text of texts) {
        expect(text).not.toContain(SECRET);
        expect(text).not.toContain(PASSWORD);
    }
});

test('opens with the right word and stays open', async ({ page }) => {
    await page.goto(ADDRESS);
    await send(page, 'verkeerd');
    await send(page, PASSWORD);
    await expect(page.getByText(SECRET)).toBeVisible();
    await page.reload();
    await expect(page.getByText(SECRET)).toBeVisible();
});

test('says how long to wait after too many tries', async ({ page }) => {
    await page.goto(ADDRESS);
    for (let count = 0; count < TRIES; count += 1) {
        await send(page, `verkeerd ${count}`);
    }
    await send(page, PASSWORD);
    await expect(page.getByRole('alert')).toContainText(
        /Je hebt dit te vaak geprobeerd\.\s+Probeer het over \d+ minu(?:ut|ten) opnieuw\./,
    );
    await expect(page.getByText(SECRET)).toHaveCount(0);
});
