import { expectAccessible } from '../fixtures/accessibility.ts';
import { expect, test } from '../fixtures/shop.ts';
import { InventedAlgolia } from './invented-algolia.ts';
import { FOUND, NOTHING_IN_HEADER, SearchField } from './search-field.ts';

const ONE_PROJECT = 'computer chromium';
const MOST_RESULTS = 8;

test('the panel starts with the favourites of the home page', async ({
    page,
}) => {
    const field = new SearchField(page);
    await field.openInHeader();
    await expect(field.input).toBeFocused();
    await expect(field.groups).toHaveText(['Gerechten']);
    await expect(field.result('Pizza Kompas')).toHaveCount(1);
    await expect(field.result('Taart Honingraat')).toHaveCount(1);
});

test('a typed word shows groups with marked letters and a price', async ({
    page,
}) => {
    const field = new SearchField(page);
    await field.openInHeader();
    await field.input.pressSequentially('kompas');
    const dish = field.result('Pizza Kompas');
    await expect(dish).toHaveAttribute('href', '/product/pizza-kompas/');
    await expect(dish.locator('mark')).toHaveText('Kompas');
    await expect(dish).toContainText('€ 12,83');
    await expect(dish).toContainText('Champignons en ui');
    await expect(field.groups.first()).toHaveText('Gerechten');
    await expectAccessible(page);
});

test('there are never more than eight results', async ({ page }) => {
    const field = new SearchField(page);
    await new InventedAlgolia(page).start();
    await field.openInHeader();
    await field.input.pressSequentially('a');
    await expect(field.results).toHaveCount(MOST_RESULTS);
    await expect(field.spoken).toHaveText(`${MOST_RESULTS} resultaten`);
});

test('the arrows and Enter open a result, with keys only', async ({
    page,
}, { project }) => {
    test.skip(project.name !== ONE_PROJECT, 'Keys are tried once.');
    const field = new SearchField(page);
    await page.goto('/contact/');
    await field.opener.focus();
    await page.keyboard.press('Enter');
    await expect(field.input).toBeFocused();
    await page.keyboard.type('zonnewijzer');
    await expect(field.spoken).toHaveText(FOUND);
    await page.keyboard.press('ArrowDown');
    await expect(field.result('Pizza Zonnewijzer')).toHaveAttribute(
        'data-highlighted',
        '',
    );
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/product\/pizza-zonnewijzer\/$/);
});

test('Enter without a marked result opens the search page', async ({
    page,
}) => {
    const field = new SearchField(page);
    await field.openInHeader();
    await field.input.pressSequentially('pizza');
    await field.input.press('Enter');
    await expect(page).toHaveURL(/\/\?s=pizza$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        /^\d+ resultaten voor “pizza”$/,
    );
});

test('the group of a page with exactly that name comes first', async ({
    page,
}) => {
    const field = new SearchField(page);
    await field.openInHeader();
    await field.input.pressSequentially('catering');
    await expect(field.groups.first()).toHaveText("Pagina's");
    await expect(field.results.first()).toHaveAttribute('href', '/catering/');
});

test('an older answer that comes later is ignored', async ({ page }) => {
    const algolia = new InventedAlgolia(page);
    await algolia.start();
    const letGo = algolia.holdBack('pizza');
    const field = new SearchField(page);
    await field.openInHeader();
    await field.input.fill('pizza');
    await expect.poll(() => algolia.wasAsked('pizza')).toBe(true);
    await field.input.fill('burger');
    await expect(field.result('Burger Tractor')).toHaveCount(1);
    letGo();
    await page.waitForTimeout(500);
    await expect(field.result('Burger Tractor')).toHaveCount(1);
    await expect(field.result('Pizza Kompas')).toHaveCount(0);
});

test('nothing found is said, also to a screen reader', async ({ page }) => {
    const field = new SearchField(page);
    await field.openInHeader();
    await field.input.pressSequentially('xyzxyz');
    await expect(field.spoken).toHaveText(NOTHING_IN_HEADER);
    await expect(field.results).toHaveCount(0);
});

test('all results open the search page with the word', async ({ page }) => {
    const field = new SearchField(page);
    await field.openInHeader();
    await field.input.pressSequentially('pizza');
    await page
        .getByRole('link', { name: 'Alle resultaten bekijken' })
        .click();
    await expect(page).toHaveURL(/\/\?s=pizza$/);
});

test('Escape closes the panel and gives the focus back', async ({ page }) => {
    const field = new SearchField(page);
    await field.openInHeader();
    await field.input.pressSequentially('pizza');
    await expect(field.spoken).toHaveText(FOUND);
    await page.keyboard.press('Escape');
    await expect(field.input).toHaveCount(0);
    await expect(field.opener).toBeFocused();
});

test('Escape closes the list below a field and keeps the word', async ({
    page,
}) => {
    const field = new SearchField(page);
    await field.openOnPage();
    await field.input.pressSequentially('pizza');
    await expect(field.result('Pizza Kompas')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(field.results).toHaveCount(0);
    await expect(field.input).toHaveValue('pizza');
});

test('a screen reader hears the number, name, group and price', async ({
    page,
}) => {
    const field = new SearchField(page);
    await field.openInHeader();
    await field.input.pressSequentially('kompas');
    await expect(field.spoken).toHaveText(FOUND);
    await expect(
        page
            .getByRole('group', { name: 'Gerechten' })
            .getByRole('option', { name: /Pizza Kompas.*12,83/ }),
    ).toHaveCount(1);
});
