import { expect, type Page, type Request, test } from '@playwright/test';

import { isDrawn, loadMessages, openReady } from '../fixtures/ready.ts';

const ARTICLES = '/kennisbank/';
const DISHES = '/producten/';
const FOUND = '/api/search/ids';
const NOWHERE = 'qqzzxx';
const TOPIC = 'onderwerp=';
const WORD = 'eten';

function partsOf(page: Page) {
    return {
        choices: page
            .getByRole('group', { name: 'Onderwerp' })
            .locator('a[href*="onderwerp="]'),
        count: page.getByRole('main').getByRole('status').first(),
        field: page.getByRole('searchbox', { name: 'Zoek een artikel' }),
    };
}

test.beforeEach(async ({ page }) => {
    await page.goto(ARTICLES);
});

test('typing searches by itself, and the cross keeps the focus', async ({
    page,
}) => {
    const { count, field } = partsOf(page);
    const all = await count.innerText();
    await field.pressSequentially(NOWHERE);
    await expect(page).toHaveURL(new RegExp(`\\?zoek=${NOWHERE}$`));
    await expect(count).not.toHaveText(all);
    await page.getByRole('button', { name: 'Zoekterm wissen' }).click();
    await expect(field).toHaveValue('');
    await expect(field).toBeFocused();
    await expect(count).toHaveText(all);
});

test('one word is one step back', async ({ page }) => {
    const { field } = partsOf(page);
    await field.fill(WORD.slice(0, 2));
    await expect(page).toHaveURL(/zoek=et$/);
    await field.fill(WORD);
    await expect(page).toHaveURL(/zoek=eten$/);
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${ARTICLES}$`));
    await expect(field).toHaveValue('');
});

test('back and forward bring back word and choice', async ({ page }) => {
    const { choices, field } = partsOf(page);
    await choices.first().click();
    await expect(page).toHaveURL(new RegExp(TOPIC));
    await field.fill(WORD);
    await expect(page).toHaveURL(/zoek=eten/);
    await page.goBack();
    await expect(field).toHaveValue('');
    await expect(choices.first()).toHaveAttribute('aria-current', 'true');
    await page.goBack();
    await expect(choices.first()).not.toHaveAttribute('aria-current');
    await page.goForward();
    await expect(choices.first()).toHaveAttribute('aria-current', 'true');
});

test('a choice is answered in the browser, without a new page', async ({
    page,
}) => {
    const { choices, count } = partsOf(page);
    const all = await count.innerText();
    const asked: string[] = [];
    page.on('request', (request) => {
        if (request.url().includes(TOPIC)) {
            asked.push(request.url());
        }
    });
    await choices.first().click();
    await expect(choices.first()).toHaveAttribute('aria-current', 'true');
    await expect(count).not.toHaveText(all);
    expect(asked).toEqual([]);
});

test('the old list stays while a word is on its way', async ({ page }) => {
    const { count, field } = partsOf(page);
    const all = await count.innerText();
    const { promise: waits, resolve: answer }: PromiseWithResolvers<void> =
        Promise.withResolvers();
    await page.route(new RegExp(FOUND), async (route) => {
        await waits;
        await route.continue();
    });
    await field.fill(NOWHERE);
    await expect(page).toHaveURL(new RegExp(`zoek=${NOWHERE}$`));
    await expect(count).toHaveAttribute('aria-busy', 'true');
    await expect(count).toHaveText(all);
    answer();
    await expect(count).not.toHaveText(all);
});

test('without internet the old list stays, with a message', async ({
    context,
    page,
}) => {
    const { count, field } = partsOf(page);
    const all = await count.innerText();
    await field.focus();
    await loadMessages(page);
    await isDrawn(page);
    await context.setOffline(true);
    await page.waitForFunction(() => !navigator.onLine);
    await field.fill(NOWHERE);
    await expect(
        page
            .getByRole('region', { name: 'Meldingen' })
            .getByText('Er is geen internet. Probeer het zo nog eens.')
            .filter({ visible: true })
            .first(),
    ).toBeVisible();
    await expect(count).toHaveText(all);
    await expect(page).toHaveURL(new RegExp(`${ARTICLES}$`));
    await context.setOffline(false);
    await field.fill(NOWHERE);
    await expect(count).not.toHaveText(all);
});

test('a word that takes too long gives the list back, and still comes', async ({
    page,
}) => {
    const { count, field } = partsOf(page);
    const all = await count.innerText();
    const { promise: waits, resolve: answer }: PromiseWithResolvers<void> =
        Promise.withResolvers();
    await page.route(new RegExp(FOUND), async (route) => {
        await waits;
        await route.continue();
    });
    await field.fill(NOWHERE);
    await expect(page.getByText(/^Dit duurt te lang\./).first()).toBeVisible({
        timeout: 25_000,
    });
    await expect(count).not.toHaveAttribute('aria-busy', 'true');
    answer();
    await expect(count).not.toHaveText(all);
});

test('a late answer never replaces a newer one', async ({ page }) => {
    const { choices, count, field } = partsOf(page);
    const newer = (await choices.first().getAttribute('href')) ?? '';
    await page.goto(newer);
    const wanted = await count.innerText();
    await page.goto(ARTICLES);
    const { promise: waits, resolve: answer }: PromiseWithResolvers<void> =
        Promise.withResolvers();
    await page.route(new RegExp(FOUND), async (route) => {
        await waits;
        await route.continue().catch(() => undefined);
    });
    const isEnded = new Promise<void>((resolve) => {
        const look = (request: Request): void => {
            if (request.url().includes(FOUND)) {
                resolve();
            }
        };
        page.on('requestfinished', look);
        page.on('requestfailed', look);
    });
    await field.fill(NOWHERE);
    await expect(page).toHaveURL(new RegExp(`zoek=${NOWHERE}$`));
    await field.fill('');
    await expect(page).toHaveURL(new RegExp(`${ARTICLES}$`));
    await choices.first().click();
    await expect(count).toHaveText(wanted);
    answer();
    await isEnded;
    await isDrawn(page);
    await expect(choices.first()).toHaveAttribute('aria-current', 'true');
    await expect(count).toHaveText(wanted);
});

test('nothing found offers a way back', async ({ page }) => {
    const { count, field } = partsOf(page);
    const all = await count.innerText();
    await field.fill('qqzzxx');
    await expect(
        page.getByRole('heading', { name: 'Geen artikelen gevonden' }),
    ).toBeVisible();
    await page.getByRole('link', { name: /^Wis/ }).last().click();
    await expect(count).toHaveText(all);
    await expect(field).toHaveValue('');
});

test('another page starts at the top with the focus on a result', async ({
    page,
}) => {
    await openReady(page, DISHES);
    await page.waitForLoadState('networkidle');
    const second = page.getByRole('link', { exact: true, name: 'Pagina 2' });
    await second.click();
    await expect(second).toHaveAttribute('aria-current', 'page');
    const results = page.locator('[data-slot=list-results]');
    await expect(results.locator(':focus')).toHaveCount(1);
    await expect(results.locator(':focus')).toBeInViewport();
});
