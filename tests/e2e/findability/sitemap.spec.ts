import type { APIRequestContext } from '@playwright/test';

import type { FoundMenu } from '../fixtures/found-menu.ts';
import type { FoundPages } from '../fixtures/found-pages.ts';
import { expect, test } from '../fixtures/shop.ts';
import { OWN_ADDRESS } from '../fixtures/store.ts';
import {
    categoryPage,
    dishPage,
    packagePage,
    termPage,
} from '../menu/shop-data.ts';
import { ONE_PROJECT, onSite, openOnce } from './look.ts';

const ENTRY = /<url>(.*?)<\/url>/gs;
const LOCATION = /<loc>([^<]+)<\/loc>/;
const CHANGED = /<lastmod>([^<]+)<\/lastmod>/;
const PHOTO = /<image:loc>([^<]+)<\/image:loc>/g;
const LONGEST_MS = 240_000;
const MOST_OF_A_KIND = 25;
const SCREENS = [
    '/zoeken/?zoek=pizza',
    '/account/',
    '/afrekenen/',
    '/winkelmandje/',
    '/winkelmandje/',
    '/zoeken/',
] as const;

interface Lists {
    readonly unwanted: readonly string[];
    readonly wanted: readonly string[];
}

async function readLists(menu: FoundMenu, pages: FoundPages): Promise<Lists> {
    const { categories, dishes, packages, terms } = await menu.read();
    const isKept = ({ address }: { readonly address: string }): boolean =>
        !address.startsWith(OWN_ADDRESS);
    const content = [
        ...(await pages.all()).map((page) => ({
            ...page,
            isListed: page.isPublished && !page.isClosed && !page.isOutOfGoogle,
        })),
        ...(await pages.articles())
            .filter(({ isInvented }) => !isInvented)
            .map(({ address, isPublished }) => ({
                address,
                isListed: isPublished,
            })),
    ].filter(({ address }) => SCREENS.every((screen) => screen !== address));
    const isBoard = new Set(
        (await pages.open())
            .filter(({ blocks }) =>
                blocks.some(({ blockType }) => blockType === 'menu-board'),
            )
            .map(({ address }) => address),
    );
    return {
        unwanted: [
            ...SCREENS,
            ...isBoard,
            ...content
                .filter(({ isListed }) => !isListed)
                .map(({ address }) => address),
            ...terms.map(termPage),
        ],
        wanted: [
            ...content
                .filter(
                    ({ address, isListed }) =>
                        isListed && !isBoard.has(address),
                )
                .map(({ address }) => address),
            ...categories.filter(isKept).map(categoryPage),
            ...packages.filter(isKept).map(packagePage),
            ...dishes.filter(isKept).map(dishPage),
        ],
    };
}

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
    menu,
    pages,
    request,
}) => {
    const { unwanted, wanted } = await readLists(menu, pages);
    const listed = (await readEntries(request)).map(({ address }) => address);
    expect(new Set(listed).size).toBe(listed.length);
    expect(listed).toEqual(expect.arrayContaining(wanted.map(onSite)));
    expect(unwanted.map(onSite).filter((one) => listed.includes(one))).toEqual(
        [],
    );
});

test('the sitemap tells when a page changed, and shows its photos', async ({
    menu,
    request,
}) => {
    const entries = await readEntries(request);
    for (const { address, changed } of entries) {
        expect(Date.parse(changed), address).toBeLessThanOrEqual(Date.now());
    }
    const withPhoto = (await menu.listed()).find(
        ({ photos }) => photos.length > 0,
    );
    const dish = entries.find(
        ({ address }) =>
            withPhoto !== undefined && address === onSite(dishPage(withPhoto)),
    );
    expect(dish?.photos.length).toBeGreaterThan(0);
    const photo = await request.get(dish?.photos[0] ?? '');
    expect(photo.status()).toBe(200);
});

test('every page of the sitemap opens without a redirect', async ({
    menu,
    pages,
    request,
}) => {
    test.setTimeout(LONGEST_MS);
    const wrong: string[] = [];
    const kinds = Object.groupBy(
        (await readLists(menu, pages)).wanted,
        (address) => address.split('/', 2)[1] ?? '',
    );
    const wanted = Object.values(kinds).flatMap((addresses = []) =>
        addresses.slice(0, MOST_OF_A_KIND),
    );
    for (const address of wanted) {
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
    menu,
    pages,
    request,
}) => {
    const answer = await request.get(onSite('/llms.txt'));
    expect(answer.status()).toBe(200);
    expect(answer.headers()['content-type']).toContain('text/plain');
    const text = await answer.text();
    expect(text).toMatch(/^# \S/);
    expect(text).toContain('## Praktisch');
    expect(text).toContain('## Menu');
    const [category] = await menu.categories();
    const articles = await pages.articles();
    const published = articles.find(
        ({ isInvented, isPublished }) => isPublished && !isInvented,
    );
    for (const address of [
        category && categoryPage(category),
        published?.address,
    ]) {
        expect(text).toContain(`(${onSite(address ?? '')})`);
    }
    for (const { address, isPublished } of articles) {
        if (!isPublished) {
            expect(text).not.toContain(onSite(address));
        }
    }
});
