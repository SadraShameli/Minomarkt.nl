import type { Page } from '@playwright/test';

import type { FoundPages } from '../fixtures/found-pages.ts';
import { expect, test } from '../fixtures/shop.ts';

const ADDRESS = '/kennisbank/';

function cardsOn(page: Page) {
    return page.locator('[data-slot=list-results]').getByRole('article');
}

function linksOn(page: Page): Promise<(string | null)[]> {
    return cardsOn(page)
        .locator('h2 a, h3 a')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
}

async function findTopic(pages: FoundPages) {
    const live = (await pages.articles()).filter(
        ({ isPublished }) => isPublished,
    );
    for (const topic of await pages.topics()) {
        const articles = live.filter((article) => article.topic === topic.id);
        if (articles.length > 0) {
            return {
                addresses: articles.map(({ address }) => address),
                topic,
            };
        }
    }
    throw new Error('No topic has a published article.');
}

test('a topic shows its articles, and the back button all of them', async ({
    page,
    pages,
}) => {
    const { addresses, topic } = await findTopic(pages);
    await page.goto(ADDRESS);
    const before = await linksOn(page);
    expect(before).not.toHaveLength(0);
    await page.getByRole('link', { exact: true, name: topic.name }).click();
    await expect(page).toHaveURL(`${ADDRESS}?_kb_category=${topic.address}`);
    await expect
        .poll(async () =>
            (await linksOn(page)).every((link) =>
                addresses.includes(link ?? ''),
            ),
        )
        .toBe(true);
    expect(await linksOn(page)).not.toHaveLength(0);
    await page.goBack();
    await expect.poll(() => linksOn(page)).toEqual(before);
});

test('an article opens from the list with its trail', async ({ page }) => {
    await page.goto(ADDRESS);
    const link = cardsOn(page).first().locator('h2 a, h3 a').first();
    const title = (await link.innerText()).replaceAll(/\s+/g, ' ').trim();
    const address = (await link.getAttribute('href')) ?? '';
    await link.click();
    await expect(page).toHaveURL(address);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(page.getByRole('main')).toHaveCount(1);
});

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('a topic is a normal link and the word a normal form', async ({
        page,
        pages,
    }) => {
        const { topic } = await findTopic(pages);
        await page.goto(`${ADDRESS}?_kb_category=${topic.address}`);
        await expect(cardsOn(page)).not.toHaveCount(0);
        await page.goto(ADDRESS);
        await page.getByRole('searchbox').fill('pizza');
        await page.getByRole('searchbox').press('Enter');
        await expect(page).toHaveURL(/_kb_search=pizza/);
    });
});
