import type { APIRequestContext } from '@playwright/test';

import {
    categories,
    dishes,
    tags,
} from '../../../infra/start-data/data/dishes.ts';
import { packages } from '../../../infra/start-data/data/packages.ts';
import { articles } from '../../../infra/start-data/data/pages.ts';
import { terms } from '../../../infra/start-data/data/terms.ts';
import { expect, test } from '../fixtures/shop.ts';
import { PUBLIC_PAGES } from '../pages-of-the-site/page-addresses.ts';
import { ONE_PROJECT, onSite, openOnce } from './look.ts';

const NOT_FOR_SEARCH: readonly string[] = ['/?s=pizza', '/menu-tv/'];
const ENTRY = /<url>(.*?)<\/url>/gs;
const LOCATION = /<loc>([^<]+)<\/loc>/;
const CHANGED = /<lastmod>([^<]+)<\/lastmod>/;
const PHOTO = /<image:loc>([^<]+)<\/image:loc>/g;
const LONGEST_MS = 120_000;

const usedTags = tags.filter(({ key }) =>
    dishes.some(
        (dish) =>
            dish.state === 'published' && dish.tags.some((tag) => tag === key),
    ),
);

const WANTED = [
    ...PUBLIC_PAGES.map(({ address }) => address).filter(
        (address) => !NOT_FOR_SEARCH.includes(address),
    ),
    ...articles
        .filter(({ state }) => state.kind === 'published')
        .map(({ address }) => `/kennisbank/${address}/`),
    ...categories.map(({ address }) => `/product-category/${address}/`),
    ...usedTags.map(({ address }) => `/product-tag/${address}/`),
    ...packages
        .filter(({ state }) => state === 'published')
        .map(({ address }) => `/pakketten/${address}/`),
    ...dishes
        .filter(({ state }) => state === 'published')
        .map(({ address }) => `/product/${address}/`),
];

const UNWANTED = [
    ...NOT_FOR_SEARCH,
    '/cart/',
    '/afrekenen/',
    '/account/',
    '/zoeken/',
    '/besloten/',
    '/in-de-maak/',
    '/voor-later/',
    ...articles
        .filter(({ state }) => state.kind !== 'published')
        .map(({ address }) => `/kennisbank/${address}/`),
    ...dishes
        .filter(({ state }) => state !== 'published')
        .map(({ address }) => `/product/${address}/`),
    ...terms.map(({ address, kind }) => `/${kind}/${address}/`),
];

async function readEntries(request: APIRequestContext) {
    const answer = await request.get(onSite('/sitemap.xml'));
    expect(answer.status()).toBe(200);
    return [...(await answer.text()).matchAll(ENTRY)].map(([, entry = '']) => ({
        address: LOCATION.exec(entry)?.[1] ?? '',
        changed: CHANGED.exec(entry)?.[1] ?? '',
        photos: [...entry.matchAll(PHOTO)].map(([, photo = '']) => photo),
    }));
}

test.beforeEach(({}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'These files are the same in every browser.',
    );
});

test('the sitemap has every public page once, and nothing private', async ({
    request,
}) => {
    const listed = (await readEntries(request)).map(({ address }) => address);
    expect(new Set(listed).size).toBe(listed.length);
    expect(listed).toEqual(
        expect.arrayContaining([...new Set(WANTED)].map(onSite)),
    );
    expect(UNWANTED.map(onSite).filter((one) => listed.includes(one))).toEqual(
        [],
    );
});

test('the sitemap tells when a page changed, and shows its photos', async ({
    request,
}) => {
    const entries = await readEntries(request);
    for (const { address, changed } of entries) {
        expect(Date.parse(changed), address).toBeLessThanOrEqual(Date.now());
    }
    const dish = entries.find(
        ({ address }) => address === onSite('/product/burger-tractor/'),
    );
    expect(dish?.photos.length).toBeGreaterThan(0);
    const photo = await request.get(dish?.photos[0] ?? '');
    expect(photo.status()).toBe(200);
});

test('every page of the sitemap opens without a redirect', async ({
    request,
}) => {
    test.setTimeout(LONGEST_MS);
    const wrong: string[] = [];
    for (const address of new Set(WANTED)) {
        const { goesTo, status } = await openOnce(request, onSite(address));
        if (status !== 200) {
            wrong.push(`${address}: ${status} ${goesTo ?? ''}`);
        }
    }
    expect(wrong).toEqual([]);
});

test('a shop that is not live keeps search engines out', async ({
    request,
}) => {
    const robots = await (await request.get(onSite('/robots.txt'))).text();
    expect(robots).toMatch(/^Disallow: \/$/m);
    expect(robots).not.toMatch(/^Allow:/m);
    for (const address of ['/', '/menu/', '/sitemap.xml']) {
        const answer = await request.get(onSite(address));
        expect(answer.headers()['x-robots-tag'], address).toContain('noindex');
    }
});

test('the text for AI services has the facts, menu and articles', async ({
    request,
}) => {
    const answer = await request.get(onSite('/llms.txt'));
    expect(answer.status()).toBe(200);
    expect(answer.headers()['content-type']).toContain('text/plain');
    const text = await answer.text();
    expect(text).toMatch(/^# \S/);
    expect(text).toContain('## Praktisch');
    expect(text).toContain('## Menu');
    for (const address of [
        '/menu/',
        '/product-category/proef-burgers/',
        '/kennisbank/een-aardappel-vullen/',
    ]) {
        expect(text).toContain(`(${onSite(address)})`);
    }
    expect(text).not.toContain('nog-zonder-einde');
});
