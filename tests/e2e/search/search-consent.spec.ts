import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import type { BrowserContext, Page } from '@playwright/test';

import { searchWordOf } from '../fixtures/found-menu.ts';
import { expect, test } from '../fixtures/shop.ts';
import { showOpener } from '../measuring/visit.ts';
import { InventedAlgolia, toRecords } from './invented-algolia.ts';
import { SearchField } from './search-field.ts';

const TOKEN_COOKIE = '_ALGOLIA';
const CLICKS_COOKIE = 'mino_search_clicks';
const DAY_SECONDS = 24 * 60 * 60;
const DAYS_KEPT = 14;

async function cookieOf(context: BrowserContext, name: string) {
    return (await context.cookies()).find((cookie) => cookie.name === name);
}

async function answerNotice(page: Page, answer: string): Promise<void> {
    await page.getByRole('button', { exact: true, name: answer }).click();
}

async function searchAndOpenResult(page: Page, dish: Dish): Promise<void> {
    const field = new SearchField(page);
    await field.opener.click();
    await field.input.fill(searchWordOf(dish));
    await field
        .result(dish.name)
        .first()
        .click({ modifiers: ['ControlOrMeta'] });
}

test('before a yes nothing is counted or kept', async ({
    context,
    menu,
    page,
}) => {
    const dish = await menu.dish();
    const algolia = new InventedAlgolia(page, toRecords([dish]));
    await algolia.start();
    await page.goto('/contact/');
    await searchAndOpenResult(page, dish);
    expect(algolia.questions).not.toHaveLength(0);
    for (const question of algolia.questions) {
        expect(question).toMatchObject({
            analytics: false,
            clickAnalytics: false,
        });
        expect(question.userToken).toBeUndefined();
    }
    expect(algolia.events).toEqual([]);
    expect(await cookieOf(context, TOKEN_COOKIE)).toBeUndefined();
    expect(await cookieOf(context, CLICKS_COOKIE)).toBeUndefined();
});

test('after a yes a click is counted and kept for 14 days', async ({
    context,
    menu,
    page,
}) => {
    const dish = await menu.dish();
    const algolia = new InventedAlgolia(page, toRecords([dish]));
    await algolia.start();
    await page.goto('/contact/');
    await answerNotice(page, 'Accepteren');
    await searchAndOpenResult(page, dish);
    await expect
        .poll(() =>
            algolia.events.filter(({ eventType }) => eventType === 'click'),
        )
        .toMatchObject([{ objectIDs: [dish.address] }]);
    const token = await cookieOf(context, TOKEN_COOKIE);
    expect(algolia.questions.at(-1)).toMatchObject({
        analytics: true,
        clickAnalytics: true,
        userToken: token?.value,
    });
    const clicks = await cookieOf(context, CLICKS_COOKIE);
    expect(decodeURIComponent(clicks?.value ?? '')).toContain(dish.address);
    const daysLeft = ((clicks?.expires ?? 0) - Date.now() / 1000) / DAY_SECONDS;
    expect(Math.round(daysLeft)).toBe(DAYS_KEPT);
});

test('a withdrawn yes stops the counting at once', async ({
    context,
    menu,
    page,
}) => {
    const dish = await menu.dish();
    const algolia = new InventedAlgolia(page, toRecords([dish]));
    await algolia.start();
    await page.goto('/privacybeleid/');
    await answerNotice(page, 'Accepteren');
    await (await showOpener(page)).click();
    await answerNotice(page, 'Weiger');
    await searchAndOpenResult(page, dish);
    expect(algolia.questions.at(-1)).toMatchObject({
        analytics: false,
        clickAnalytics: false,
    });
    expect(algolia.questions.at(-1)?.userToken).toBeUndefined();
    expect(algolia.events).toEqual([]);
    expect(await cookieOf(context, TOKEN_COOKIE)).toBeUndefined();
    expect(await cookieOf(context, CLICKS_COOKIE)).toBeUndefined();
});
