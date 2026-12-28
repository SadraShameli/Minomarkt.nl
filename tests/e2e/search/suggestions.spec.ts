import { amountText } from '@minomarkt/shared/amounts';
import { PageLink } from '@minomarkt/web/src/content/utilities/page-link-list';

import { expectAccessible } from '../fixtures/accessibility.ts';
import { searchWordOf } from '../fixtures/found-menu.ts';
import { isDrawn } from '../fixtures/ready.ts';
import { expect, test } from '../fixtures/shop.ts';
import { dishPage } from '../menu/shop-data.ts';
import { InventedAlgolia, toRecords } from './invented-algolia.ts';
import { FOUND, NOTHING_IN_HEADER, SearchField } from './search-field.ts';

const ONE_PROJECT = 'computer chromium';
const MOST_RESULTS = 8;

test('the panel starts with the favourites of the home page', async ({
    menu,
    page,
}) => {
    const field = new SearchField(page);
    await field.openInHeader();
    await expect(field.input).toBeFocused();
    await expect(field.groups).toHaveText(['Gerechten']);
    const { categories, dishes } = await menu.read();
    const best = categories.flatMap(({ bestSoldDishIds }) => bestSoldDishIds);
    const names = dishes.map(({ name }) => name);
    expect(best.length).toBeGreaterThan(0);
    await expect(field.results).not.toHaveCount(0);
    for (const text of await field.results.allInnerTexts()) {
        expect(
            names.some((name) => text.includes(name)),
            text,
        ).toBe(true);
    }
});

test('a typed word shows groups with marked letters and a price', async ({
    menu,
    page,
}) => {
    const field = new SearchField(page);
    await field.openInHeader();
    const dish = await menu.dish();
    const word = searchWordOf(dish);
    await field.input.pressSequentially(word);
    const found = field.result(dish.name).first();
    await expect(found).toHaveAttribute('href', dishPage(dish));
    await expect(found.locator('mark').first()).toHaveText(
        new RegExp(word, 'i'),
    );
    await expect(found).toContainText(amountText(dish.priceCents ?? 0));
    await expect(field.groups.first()).toHaveText('Gerechten');
    await expectAccessible(page);
});

test('there are never more than eight results', async ({ menu, page }) => {
    const field = new SearchField(page);
    await new InventedAlgolia(page, toRecords(await menu.listed())).start();
    await field.openInHeader();
    await field.input.pressSequentially('a');
    await expect(field.results).toHaveCount(MOST_RESULTS);
    await expect(field.spoken).toHaveText(`${MOST_RESULTS} resultaten`);
});

test('the arrows and Enter open a result, with keys only', async ({
    menu,
    page,
}, { project }) => {
    test.skip(project.name !== ONE_PROJECT, 'Keys are tried once.');
    const field = new SearchField(page);
    await page.goto('/contact/');
    await field.opener.focus();
    await page.keyboard.press('Enter');
    await expect(field.input).toBeFocused();
    const dish = await menu.dish();
    await page.keyboard.type(dish.name);
    await expect(field.spoken).toHaveText(FOUND);
    await page.keyboard.press('ArrowDown');
    await expect(field.results.first()).toHaveAttribute('data-highlighted', '');
    const address = await field.results.first().getAttribute('href');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(address ?? '');
});

test('Enter without a marked result opens the search page', async ({
    page,
}) => {
    const field = new SearchField(page);
    await field.openInHeader();
    await field.input.pressSequentially('pizza');
    await field.input.press('Enter');
    await expect(page).toHaveURL(/\/zoeken\/\?zoek=pizza$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        /^\d+ resultaten voor “pizza”$/,
    );
});

test('the group of a page with exactly that name comes first', async ({
    page,
    pages,
}) => {
    const { address, title } = await pages.chosen(PageLink.Catering);
    const field = new SearchField(page);
    await field.openInHeader();
    await field.input.pressSequentially(title);
    await expect(field.groups.first()).toHaveText('Pagina’s');
    await expect(field.results.first()).toHaveAttribute('href', address);
});

test('an older answer that comes later is ignored', async ({ menu, page }) => {
    const [first, second] = [
        await menu.dish(),
        await menu.dishWithout(searchWordOf(await menu.dish())),
    ];
    const [slow, quick] = [searchWordOf(first), searchWordOf(second)];
    const algolia = new InventedAlgolia(page, toRecords([first, second]));
    await algolia.start();
    const letGo = algolia.holdBack(slow);
    const late = page.waitForResponse(
        (response) => algolia.wordOf(response.request()) === slow,
    );
    const field = new SearchField(page);
    await field.openInHeader();
    await field.input.fill(slow);
    await expect.poll(() => algolia.wasAsked(slow)).toBe(true);
    await field.input.fill(quick);
    await expect(field.result(second.name)).toHaveCount(1);
    letGo();
    await (await late).finished();
    await isDrawn(page);
    await expect(field.result(second.name)).toHaveCount(1);
    await expect(field.result(first.name)).toHaveCount(0);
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
    await page.getByRole('link', { name: 'Alle resultaten bekijken' }).click();
    await expect(page).toHaveURL(/\/zoeken\/\?zoek=pizza$/);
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
    await expect(field.results.first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(field.results).toHaveCount(0);
    await expect(field.input).toHaveValue('pizza');
});

test('a screen reader hears the number, name, group and price', async ({
    menu,
    page,
}) => {
    const field = new SearchField(page);
    await field.openInHeader();
    const dish = await menu.dish();
    await field.input.pressSequentially(searchWordOf(dish));
    await expect(field.spoken).toHaveText(FOUND);
    await expect(
        page
            .getByRole('group', { name: 'Gerechten' })
            .getByRole('option')
            .filter({ hasText: dish.name })
            .filter({ hasText: amountText(dish.priceCents ?? 0) })
            .first(),
    ).toBeAttached();
});
