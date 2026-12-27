import { articles } from '@minomarkt/infra/start-data/data/pages';

import { expect, test } from '../fixtures/shop.ts';
import { ONE_PROJECT, onSite, openOnce } from './look.ts';

const ITEM = /<item>(.*?)<\/item>/gs;
const LONGEST_FEED = 50;

const PUBLISHED = articles.filter(({ state }) => state.kind === 'published');

function partOf(item: string, name: string): string {
    const [, part = ''] =
        new RegExp(
            `<${name}>(?:<!\\[CDATA\\[)?(.*?)(?:\\]\\]>)?</${name}>`,
            's',
        ).exec(item) ?? [];
    return part;
}

test.beforeEach(({}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'The news feed is the same in every browser.',
    );
});

test('the news feed has the published articles, newest first', async ({
    request,
}) => {
    const answer = await request.get(onSite('/feed/'));
    expect(answer.status()).toBe(200);
    expect(answer.headers()['content-type']).toContain('application/rss+xml');
    const items = [...(await answer.text()).matchAll(ITEM)].map(
        ([, item = '']) => ({
            address: partOf(item, 'link'),
            moment: Date.parse(partOf(item, 'pubDate')),
            photo: /<enclosure[^>]*url="([^"]+)"/.exec(item)?.[1] ?? '',
            summary: partOf(item, 'description'),
            title: partOf(item, 'title'),
        }),
    );
    expect(items.length).toBeLessThanOrEqual(LONGEST_FEED);
    const moments = items.map(({ moment }) => moment);
    expect(moments).toEqual(moments.toSorted((one, other) => other - one));
    for (const { address, summary, title } of PUBLISHED) {
        const item = items.find(
            (one) => one.address === onSite(`/kennisbank/${address}/`),
        );
        expect(item).toMatchObject({ summary, title });
        const photo = await request.get(item?.photo ?? '');
        expect(photo.headers()['content-type']).toMatch(/^image\//);
    }
    const listed = items.map(({ address }) => address);
    for (const { address, state } of articles) {
        if (state.kind !== 'published') {
            expect(listed).not.toContain(onSite(`/kennisbank/${address}/`));
        }
    }
});

test('a page names the feed, and the feed needs its slash', async ({
    page,
    request,
}) => {
    await page.goto('/kennisbank/');
    await expect(
        page.locator('link[type="application/rss+xml"]').first(),
    ).toHaveAttribute('href', /\/feed\/$/);
    expect((await openOnce(request, onSite('/feed'))).goesTo).toBe('/feed/');
});
