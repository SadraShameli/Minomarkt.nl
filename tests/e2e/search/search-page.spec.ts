import type { Page } from '@playwright/test';

import { expectAccessible } from '../fixtures/accessibility.ts';
import type { FoundMenu } from '../fixtures/found-menu.ts';
import type { FoundPages } from '../fixtures/found-pages.ts';
import { isAlive, openReady } from '../fixtures/ready.ts';
import {
    expect,
    foundCard,
    LONGEST_FOLLOWING_MS,
    ONE_PROJECT,
    test,
    untilSearchShows,
} from './own-dishes.ts';
import { SearchField } from './search-field.ts';

const DISHES_PER_PAGE = 15;
const MORE_THAN_A_PAGE = 17;
const LONGEST_TYPING_MS = 5800;

function resultsOf(page: Page) {
    return page
        .getByRole('region', { name: 'Gerechten' })
        .getByRole('heading', { level: 3 });
}

async function sharedWord(menu: FoundMenu, pages: FoundPages) {
    const dishes = await menu.listed();
    for (const article of await pages.articles()) {
        const words =
            article.isPublished && !article.isInvented
                ? (article.title.toLowerCase().match(/[a-z]{5,}/g) ?? [])
                : [];
        for (const word of words) {
            const dish = dishes.find(({ name }) =>
                name.toLowerCase().split(/\s+/).includes(word),
            );
            if (dish !== undefined) {
                return { article, dish, word };
            }
        }
    }
    throw new Error('No article and dish share a word.');
}

test('a word shows its results per kind', async ({ menu, page, pages }) => {
    const { article, dish, word } = await sharedWord(menu, pages);
    await page.goto(`/zoeken/?zoek=${word}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        new RegExp(`^\\d+ resultaten voor “${word}”$`),
    );
    await expect(foundCard(page, dish.name).first()).toBeVisible();
    await expect(
        page.getByRole('region', { name: 'Kennisbank' }),
    ).toContainText(article.title);
    await expectAccessible(page);
});

test('a chosen kind stands alone, and in the address', async ({
    menu,
    page,
    pages,
}) => {
    const { word } = await sharedWord(menu, pages);
    await openReady(page, `/zoeken/?zoek=${word}`);
    const kinds = page.getByRole('group', { name: 'Soort' });
    const articles = kinds.getByRole('link', { name: 'Kennisbank' });
    await isAlive(articles);
    await articles.click();
    await expect(page).toHaveURL(/soort=artikel/);
    await expect(page.getByRole('region', { name: 'Gerechten' })).toHaveCount(
        0,
    );
    await expect(
        page
            .getByRole('region', { name: 'Kennisbank' })
            .getByRole('link')
            .and(page.locator(':focus')),
    ).toHaveCount(1);
    await page.reload();
    await expect(
        page.getByRole('region', { name: 'Kennisbank' }),
    ).toBeVisible();
    await expect(
        kinds.getByRole('link', { name: 'Kennisbank' }),
    ).toHaveAttribute('aria-current', 'true');
    await page.goBack();
    await expect(page.getByRole('region', { name: 'Gerechten' })).toBeVisible();
});

test('without a word it asks what you look for', async ({ page }) => {
    await page.goto('/zoeken/');
    await expect(
        page.getByRole('heading', {
            level: 1,
            name: 'Waar ben je naar op zoek?',
        }),
    ).toBeVisible();
    await expect(
        page
            .getByRole('list', { name: 'Probeer een zoekwoord' })
            .getByRole('link'),
    ).toHaveText(['kapsalon', 'pizza', 'burger', 'catering']);
    await expect(
        page.getByRole('heading', { name: 'Favorieten' }),
    ).toBeVisible();
    await expect(
        page.getByRole('list', { name: 'Categorieën' }).getByRole('link'),
    ).not.toHaveCount(0);
    await expect(
        page
            .getByRole('list', { name: 'Categorieën' })
            .getByRole('link', { name: /Pakketten/ }),
    ).toHaveCount(1);
});

test.describe('words that type themselves', () => {
    test('stop when the visitor does something', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await page.clock.install();
        await page.goto('/zoeken/');
        const input = page.locator('main input[name=zoek][type=search]');
        await expect(input).not.toHaveAttribute('placeholder', 'Zoeken');
        await input.click();
        await expect(input).toHaveAttribute('placeholder', 'Zoeken');
        await page.clock.runFor(LONGEST_TYPING_MS);
        await expect(input).toHaveAttribute('placeholder', 'Zoeken');
    });

    test('never start with reduced motion', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.clock.install();
        await openReady(page, '/zoeken/');
        await page.clock.runFor(LONGEST_TYPING_MS);
        await expect(
            page.locator('main input[name=zoek][type=search]'),
        ).toHaveAttribute('placeholder', 'Zoeken');
    });
});

test('nothing found gives another way on', async ({ page }) => {
    await page.goto('/zoeken/?zoek=xyzxyz');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Geen resultaten voor “xyzxyz”',
    );
    await expect(
        page.getByRole('heading', { name: 'Probeer een ander zoekwoord' }),
    ).toBeVisible();
    await expect(
        page.getByRole('heading', { name: 'Favorieten' }),
    ).toBeVisible();
    await expect(page.getByRole('list', { name: 'Categorieën' })).toBeVisible();
});

test('signs alone find nothing, and code stays text', async ({ page }) => {
    await page.goto('/zoeken/?zoek=%21%3F');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Geen resultaten voor “!?”',
    );
    await page.goto(`/zoeken/?zoek=${encodeURIComponent('<b>xyz</b>')}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Geen resultaten voor “<b>xyz</b>”',
    );
});

test('the back button brings the word back', async ({ page }) => {
    const input = page.locator('main input[name=zoek][type=search]');
    const words = page.getByRole('list', { name: 'Probeer een zoekwoord' });
    await page.goto('/zoeken/');
    await words.getByRole('link', { name: 'pizza' }).click();
    await expect(resultsOf(page).first()).toBeVisible();
    await expect(input).toHaveValue('pizza');
    await page.goBack();
    await expect(words).toBeVisible();
    await expect(input).toHaveValue('');
    await page.goForward();
    await expect(input).toHaveValue('pizza');
});

test('the page stays out of Google, and the home page stays itself', async ({
    page,
}) => {
    await page.goto('/zoeken/');
    await expect(page).toHaveURL(/\/zoeken\/$/);
    await expect(page.locator('meta[name=robots]')).toHaveAttribute(
        'content',
        /noindex/,
    );
    await page.goto('/');
    await expect(page.getByText('Waar ben je naar op zoek?')).toHaveCount(0);
});

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('the form gives the same page', async ({ page }) => {
        await page.goto('/zoeken/');
        const input = page.locator('main input[name=zoek][type=search]');
        await input.fill('pizza');
        await input.press('Enter');
        await expect(page).toHaveURL(/\/zoeken\/\?zoek=pizza$/);
        await expect(resultsOf(page).first()).toBeVisible();
        await expect(new SearchField(page).results).toHaveCount(0);
    });
});

test('many dishes come in pages, and page 9 is the last one', async ({
    ownDishes,
    page,
}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'The dishes belong to the whole shop, so one browser makes them.',
    );
    test.setTimeout(4 * LONGEST_FOLLOWING_MS);
    const word = `proefhap${crypto
        .randomUUID()
        .replaceAll(/[^a-f]/g, '')
        .slice(0, 8)}`;
    for (let number = 1; number <= MORE_THAN_A_PAGE; number += 1) {
        await ownDishes.make({ name: `${word} ${number}` });
    }
    await untilSearchShows(page, word, async () => {
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(
            `${MORE_THAN_A_PAGE} resultaten voor “${word}”`,
            { timeout: 1000 },
        );
    });
    const cards = page
        .getByRole('region', { name: 'Gerechten' })
        .getByRole('heading', { level: 3 })
        .filter({ visible: true });
    await expect(cards).toHaveCount(DISHES_PER_PAGE);
    const second = page.getByRole('link', { name: 'Pagina 2' });
    await isAlive(second);
    await second.click();
    await expect(page).toHaveURL(/pagina=2/);
    await expect(cards.last()).toBeVisible();
    await expect(
        page
            .getByRole('region', { name: 'Gerechten' })
            .getByRole('listitem')
            .filter({ visible: true })
            .first()
            .locator(':focus'),
    ).toHaveCount(1);
    await page.goto(`/zoeken/?zoek=${word}&soort=gerecht&pagina=9`);
    await expect(page.getByRole('link', { name: 'Pagina 2' })).toHaveAttribute(
        'aria-current',
        'page',
    );
});
