import type { Page } from '@playwright/test';

import { expect, ownName, test as base } from '../content/content-test.ts';
import { expectAccessible } from '../fixtures/accessibility.ts';

const TRIES = 10;

interface ClosedPage {
    readonly address: string;
    readonly password: string;
    readonly secret: string;
}

const test = base.extend<{ closed: ClosedPage }>({
    closed: async ({ content }, use) => {
        const password = ownName('woord').replace(' ', '-');
        const secret = ownName('Alleen voor wie het weet');
        const { address } = await content.make('pages', {
            _status: 'published',
            blocks: [{ blockType: 'ordering-facts', title: secret }],
            password,
            title: ownName('Besloten'),
        });
        await use({ address: `/${String(address)}/`, password, secret });
    },
});

async function send(page: Page, password: string): Promise<void> {
    await page.getByLabel('Wachtwoord').fill(password);
    const answer = page.waitForResponse(
        (response) => response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Pagina openen' }).click();
    await answer;
}

function collectAnswers(page: Page, address: string): Promise<string>[] {
    const answers: Promise<string>[] = [];
    page.on('response', (response) => {
        if (new URL(response.url()).pathname === address) {
            answers.push(response.text().catch(() => ''));
        }
    });
    return answers;
}

test('refuses a wrong word and gives nothing away', async ({
    closed,
    page,
}) => {
    const answers = collectAnswers(page, closed.address);
    await page.goto(closed.address);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Deze pagina is beveiligd',
    );
    await expectAccessible(page);

    await send(page, 'verkeerd');
    await expect(page.getByRole('main').getByRole('alert')).toContainText(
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
        expect(text).not.toContain(closed.secret);
        expect(text).not.toContain(closed.password);
    }
});

test('opens with the right word and stays open', async ({ closed, page }) => {
    await page.goto(closed.address);
    await send(page, 'verkeerd');
    await send(page, closed.password);
    await expect(page.getByText(closed.secret)).toBeVisible();
    await page.reload();
    await expect(page.getByText(closed.secret)).toBeVisible();
});

test('says how long to wait after too many tries', async ({ closed, page }) => {
    await page.goto(closed.address);
    for (let count = 0; count < TRIES; count += 1) {
        await send(page, `verkeerd ${count}`);
    }
    await send(page, closed.password);
    await expect(page.getByRole('main').getByRole('alert')).toContainText(
        /Je hebt dit te vaak geprobeerd\.\s+Probeer het over \d+ minu(?:ut|ten) opnieuw\./,
    );
    await expect(page.getByText(closed.secret)).toHaveCount(0);
});

test('the ring is 3 pixels wide, and stands 3 pixels away', async ({
    closed,
    page,
}) => {
    await page.goto(closed.address);
    const button = page.getByRole('button', { name: 'Pagina openen' });
    await page.getByLabel('Wachtwoord').focus();
    await page.keyboard.press('Tab');
    await expect(button).toBeFocused();
    await expect(button).toHaveCSS('outline-style', 'solid');
    await expect(button).toHaveCSS('outline-width', '3px');
    await expect(button).toHaveCSS('outline-offset', '3px');
});
