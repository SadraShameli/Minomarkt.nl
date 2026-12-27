import { expect, type Page, test } from '@playwright/test';

const ARTICLES = '/kennisbank/';
const DISHES = '/producten/';
const TOPIC = /_kb_category=koken/;

function partsOf(page: Page) {
    return {
        choice: (name: string) =>
            page
                .getByRole('group', { name: 'Onderwerp' })
                .getByRole('link', { exact: true, name }),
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
    await field.pressSequentially('aardappel');
    await expect(page).toHaveURL(/\?_kb_search=aardappel$/);
    await expect(count).not.toHaveText(all);
    await page.getByRole('button', { name: 'Zoekterm wissen' }).click();
    await expect(field).toHaveValue('');
    await expect(field).toBeFocused();
    await expect(count).toHaveText(all);
});

test('one word is one step back', async ({ page }) => {
    const { field } = partsOf(page);
    await field.fill('aard');
    await expect(page).toHaveURL(/_kb_search=aard$/);
    await field.fill('aardappel');
    await expect(page).toHaveURL(/_kb_search=aardappel$/);
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${ARTICLES}$`));
    await expect(field).toHaveValue('');
});

test('back and forward bring back word and choice', async ({ page }) => {
    const { choice, field } = partsOf(page);
    await choice('Koken').click();
    await expect(page).toHaveURL(TOPIC);
    await field.fill('aardappel');
    await expect(page).toHaveURL(/_kb_search=aardappel/);
    await page.goBack();
    await expect(field).toHaveValue('');
    await expect(choice('Koken')).toHaveAttribute('aria-current', 'true');
    await page.goBack();
    await expect(choice('Koken')).not.toHaveAttribute('aria-current');
    await page.goForward();
    await expect(choice('Koken')).toHaveAttribute('aria-current', 'true');
});

test('a choice moves at once, before the answer', async ({ page }) => {
    const { choice, count } = partsOf(page);
    const all = await count.innerText();
    let answer = () => {};
    const waits = new Promise<void>((resolve) => {
        answer = resolve;
    });
    await page.route(TOPIC, async (route) => {
        await waits;
        await route.continue();
    });
    await choice('Koken').click();
    await expect(choice('Koken')).toHaveAttribute('aria-current', 'true');
    await expect(count).toHaveAttribute('aria-busy', 'true');
    await expect(count).toHaveText(all);
    answer();
    await expect(count).not.toHaveText(all);
});

test('without internet the old list stays, with a message', async ({
    context,
    page,
}) => {
    const { choice, count } = partsOf(page);
    const all = await count.innerText();
    await context.setOffline(true);
    await choice('Koken').click();
    const message = page.getByText(
        'Er is geen internet. Probeer het zo nog eens.',
    );
    await expect(message.first()).toBeVisible();
    await expect(count).toHaveText(all);
    await expect(choice('Koken')).not.toHaveAttribute('aria-current');
    await context.setOffline(false);
    await choice('Koken').click();
    await expect(count).not.toHaveText(all);
    await expect(message).toHaveCount(0);
});

test('a list that takes too long goes back, and still comes', async ({
    page,
}) => {
    const { choice, count } = partsOf(page);
    const all = await count.innerText();
    let answer = () => {};
    const waits = new Promise<void>((resolve) => {
        answer = resolve;
    });
    await page.route(TOPIC, async (route) => {
        await waits;
        await route.continue();
    });
    await choice('Koken').click();
    await expect(page.getByText(/^Dit duurt te lang\./).first()).toBeVisible({
        timeout: 25_000,
    });
    await expect(choice('Koken')).not.toHaveAttribute('aria-current');
    answer();
    await expect(count).not.toHaveText(all);
    await expect(choice('Koken')).toHaveAttribute('aria-current', 'true');
});

test('a late answer never replaces a newer one', async ({ page }) => {
    const { choice, count } = partsOf(page);
    await page.route(TOPIC, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        await route.continue().catch(() => undefined);
    });
    await choice('Koken').click();
    await choice('Samen eten').click();
    await expect(page).toHaveURL(/_kb_category=samen-eten$/);
    await expect(count).toHaveText(/^1.artikel$/);
    await page.waitForTimeout(2000);
    await expect(choice('Samen eten')).toHaveAttribute('aria-current', 'true');
    await expect(count).toHaveText(/^1.artikel$/);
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
