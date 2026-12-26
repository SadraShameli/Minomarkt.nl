import type { Page } from '@playwright/test';

import { articles, topics } from '../../../infra/start-data/data/pages.ts';
import { expect, test } from '../fixtures/shop.ts';

const ADDRESS = '/kennisbank/';
const live = articles.filter(({ state }) => state.kind === 'published');
const [topic] = topics;
const ofTopic = live.filter((article) => article.topic === topic.key);

function cardsOn(page: Page) {
    return page.locator('[data-slot=list-results]').getByRole('article');
}

test('a topic shows its articles, and the back button all of them', async ({
    page,
}) => {
    await page.goto(ADDRESS);
    await expect(cardsOn(page)).toHaveCount(live.length);
    await page.getByRole('link', { exact: true, name: topic.name }).click();
    await expect(page).toHaveURL(`${ADDRESS}?_kb_category=${topic.address}`);
    await expect(cardsOn(page)).toHaveCount(ofTopic.length);
    await page.goBack();
    await expect(cardsOn(page)).toHaveCount(live.length);
});

test('an article opens from the list with its trail', async ({ page }) => {
    const [article] = ofTopic;
    await page.goto(ADDRESS);
    await cardsOn(page)
        .getByRole('link', { name: article?.title ?? '' })
        .click();
    await expect(page).toHaveURL(`${ADDRESS}${article?.address ?? ''}/`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        article?.title ?? '',
    );
    await expect(page.getByRole('main')).toHaveCount(1);
});

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('a topic is a normal link and the word a normal form', async ({
        page,
    }) => {
        await page.goto(`${ADDRESS}?_kb_category=${topic.address}`);
        await expect(cardsOn(page)).toHaveCount(ofTopic.length);
        await page.goto(ADDRESS);
        await page.getByRole('searchbox').fill('aardappel');
        await page.getByRole('searchbox').press('Enter');
        await expect(page).toHaveURL(/_kb_search=aardappel/);
    });
});
