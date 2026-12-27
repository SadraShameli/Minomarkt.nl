import { expect, type Page, test } from '@playwright/test';

const ARTICLES = '/kennisbank/';
const DISHES = '/producten/';
const TOPIC = /_kb_category=/;
const WORD = 'eten';

function partsOf(page: Page) {
    return {
        choices: page
            .getByRole('group', { name: 'Onderwerp' })
            .locator('a[href*="_kb_category="]'),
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
    await field.pressSequentially('qqzzxx');
    await expect(page).toHaveURL(/\?_kb_search=qqzzxx$/);
    await expect(count).not.toHaveText(all);
    await page.getByRole('button', { name: 'Zoekterm wissen' }).click();
    await expect(field).toHaveValue('');
    await expect(field).toBeFocused();
    await expect(count).toHaveText(all);
});

test('one word is one step back', async ({ page }) => {
    const { field } = partsOf(page);
    await field.fill(WORD.slice(0, 2));
    await expect(page).toHaveURL(/_kb_search=et$/);
    await field.fill(WORD);
    await expect(page).toHaveURL(/_kb_search=eten$/);
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${ARTICLES}$`));
    await expect(field).toHaveValue('');
});

test('back and forward bring back word and choice', async ({ page }) => {
    const { choices, field } = partsOf(page);
    await choices.first().click();
    await expect(page).toHaveURL(TOPIC);
    await field.fill(WORD);
    await expect(page).toHaveURL(/_kb_search=eten/);
    await page.goBack();
    await expect(field).toHaveValue('');
    await expect(choices.first()).toHaveAttribute('aria-current', 'true');
    await page.goBack();
    await expect(choices.first()).not.toHaveAttribute('aria-current');
    await page.goForward();
    await expect(choices.first()).toHaveAttribute('aria-current', 'true');
});

test('a choice moves at once, before the answer', async ({ page }) => {
    const { choices, count } = partsOf(page);
    const all = await count.innerText();
    const { promise: waits, resolve: answer }: PromiseWithResolvers<void> =
        Promise.withResolvers();
    await page.route(TOPIC, async (route) => {
        await waits;
        await route.continue();
    });
    await choices.first().click();
    await expect(choices.first()).toHaveAttribute('aria-current', 'true');
    await expect(count).toHaveAttribute('aria-busy', 'true');
    await expect(count).toHaveText(all);
    answer();
    await expect(count).not.toHaveText(all);
});

test('without internet the old list stays, with a message', async ({
    context,
    page,
}) => {
    const { choices, count } = partsOf(page);
    const all = await count.innerText();
    await context.setOffline(true);
    await choices.first().click();
    const message = page.getByText(
        'Er is geen internet. Probeer het zo nog eens.',
    );
    await expect(message.first()).toBeVisible();
    await expect(count).toHaveText(all);
    await expect(choices.first()).not.toHaveAttribute('aria-current');
    await context.setOffline(false);
    await choices.first().click();
    await expect(count).not.toHaveText(all);
    await expect(message).toHaveCount(0);
});

test('a list that takes too long goes back, and still comes', async ({
    page,
}) => {
    const { choices, count } = partsOf(page);
    const all = await count.innerText();
    const { promise: waits, resolve: answer }: PromiseWithResolvers<void> =
        Promise.withResolvers();
    await page.route(TOPIC, async (route) => {
        await waits;
        await route.continue();
    });
    await choices.first().click();
    await expect(page.getByText(/^Dit duurt te lang\./).first()).toBeVisible({
        timeout: 25_000,
    });
    await expect(choices.first()).not.toHaveAttribute('aria-current');
    answer();
    await expect(count).not.toHaveText(all);
    await expect(choices.first()).toHaveAttribute('aria-current', 'true');
});

test('a late answer never replaces a newer one', async ({ page }) => {
    const { choices, count } = partsOf(page);
    const newer = (await choices.nth(1).getAttribute('href')) ?? '';
    await page.goto(newer);
    const wanted = await count.innerText();
    await page.goto(ARTICLES);
    await page.route(TOPIC, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        await route.continue().catch(() => undefined);
    });
    await choices.first().click();
    await choices.nth(1).click();
    await expect(page).toHaveURL(newer);
    await expect(count).toHaveText(wanted);
    await page.waitForTimeout(2000);
    await expect(choices.nth(1)).toHaveAttribute('aria-current', 'true');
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
    await page.goto(DISHES);
    const second = page.getByRole('link', { exact: true, name: 'Pagina 2' });
    await second.click();
    await expect(second).toHaveAttribute('aria-current', 'page');
    const results = page.locator('[data-slot=list-results]');
    await expect(results.locator(':focus')).toHaveCount(1);
    await expect(results.locator(':focus')).toBeInViewport();
});
