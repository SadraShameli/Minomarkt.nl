import type { Page } from '@playwright/test';
import { z } from 'zod';

import { expect, test } from '../fixtures/shop.ts';

const REVIEWS = '/admin/shop/settings/reviews';
const WITHIN = { timeout: 10_000 };

const Heard = z.array(z.object({ ids: z.array(z.string()), kind: z.string() }));

const Reviews = z.object({
    content: z.object({ pauseDays: z.number() }),
    version: z.string().nullable(),
});

declare global {
    interface Window {
        heard: string[];
    }
}

async function listen(page: Page): Promise<void> {
    await page.goto('/app/settings');
    await page.evaluate(
        () =>
            new Promise<void>((resolve) => {
                window.heard = [];
                const source = new EventSource('/admin/shop/live');
                source.addEventListener('message', ({ data }) => {
                    window.heard.push(String(data));
                });
                source.addEventListener('open', () => resolve());
            }),
    );
}

async function heardBy(page: Page) {
    const heard = await page.evaluate(() => window.heard);
    return Heard.parse(heard.map((text): unknown => JSON.parse(text)));
}

async function savePause(page: Page, change: number): Promise<void> {
    await expect(async () => {
        const response = await page.request.get(REVIEWS);
        const { content, version } = Reviews.parse(await response.json());
        const saved = await page.request.post(REVIEWS, {
            data: {
                content: { pauseDays: content.pauseDays + change },
                version,
            },
        });
        expect(saved.ok()).toBe(true);
    }).toPass(WITHIN);
}

test('a change is on two dashboards within 10 seconds', async ({
    ownerPage,
    staffPage,
}) => {
    await listen(ownerPage);
    await listen(staffPage);
    await savePause(ownerPage, 1);
    try {
        for (const page of [ownerPage, staffPage]) {
            await expect
                .poll(() => heardBy(page), WITHIN)
                .toContainEqual({ ids: ['reviews'], kind: 'settings' });
        }
    } finally {
        await savePause(ownerPage, -1);
    }
});

test('a visitor without a session hears nothing', async ({
    ownerPage,
    playwright,
}) => {
    await ownerPage.goto('/app/settings');
    const stranger = await playwright.request.newContext({
        baseURL: new URL(ownerPage.url()).origin,
    });
    const response = await stranger.get('/admin/shop/live');
    expect(response.status()).toBe(401);
    await stranger.dispose();
});
