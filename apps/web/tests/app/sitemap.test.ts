import type { Category, Photo } from '@minomarkt/shared/shapes/catalogue';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import sitemap from '~/app/sitemap';

import { sampleDish, samplePackage } from '../sample-dish';

const { readers, SITE } = vi.hoisted(() => ({
    readers: {
        readArticles: vi.fn(),
        readGlobal: vi.fn(),
        readMenu: vi.fn(),
        readFixedTitleLanguages: vi.fn(),
        readPage: vi.fn(),
        readPages: vi.fn(),
        readTopics: vi.fn(),
    },
    SITE: 'https://shop.example.test',
}));

vi.mock('next/server', () => ({ connection: () => Promise.resolve() }));
vi.mock('~/environment', () => ({ environment: { SITE_ADDRESS: SITE } }));
vi.mock('~/server/content/articles', () => ({
    readArticles: readers.readArticles,
    readTopics: readers.readTopics,
}));
vi.mock('~/server/content/page-list', () => ({
    readPages: readers.readPages,
}));
vi.mock('~/server/content/pages', () => ({
    readPage: readers.readPage,
}));
vi.mock('~/server/content/site', () => ({ readGlobal: readers.readGlobal }));
vi.mock('~/server/content/title-languages', () => ({
    readFixedTitleLanguages: readers.readFixedTitleLanguages,
}));
vi.mock('~/server/shop', () => ({ readMenu: readers.readMenu }));

const CHANGED = '2027-01-04T09:00:00.000Z';
const LATER = '2027-01-08T09:00:00.000Z';

function photo(name: string): Photo {
    return {
        address: `/api/media/file/${name}.jpg`,
        alternativeText: name,
        id: name,
    };
}

function photoAddress(name: string): string {
    return `${SITE}/api/media/file/${name}.jpg`;
}

function page(address: string, changes: object = {}) {
    return {
        address,
        blocks: [],
        id: address,
        isOutOfGoogle: false,
        needsPassword: false,
        photo: null,
        searchDescription: '',
        searchTitle: '',
        text: null,
        title: address,
        titleLanguages: [],
        updatedAt: CHANGED,
        ...changes,
    };
}

function screen(address: string, blockType: string) {
    return page(address, { blocks: [{ blockType, id: blockType }] });
}

function showPages(...pages: ReturnType<typeof page>[]): void {
    readers.readPages.mockResolvedValue(pages);
    readers.readPage.mockImplementation((address: string) =>
        Promise.resolve(pages.find((one) => one.address === address) ?? null),
    );
}

function showMenu(changes: object = {}): void {
    readers.readMenu.mockResolvedValue({
        categories: [],
        dishes: [],
        offers: [],
        packages: [],
        terms: [],
        ...changes,
    });
}

async function addresses(): Promise<string[]> {
    return (await sitemap()).map(({ url }) => url.replace(SITE, ''));
}

async function entry(address: string) {
    return (await sitemap()).find(({ url }) => url === `${SITE}${address}`);
}

beforeEach(() => {
    showPages();
    showMenu();
    readers.readArticles.mockResolvedValue([]);
    readers.readTopics.mockResolvedValue([]);
    readers.readFixedTitleLanguages.mockResolvedValue([]);
    readers.readGlobal.mockResolvedValue({
        photoOfPackage: null,
        updatedAt: null,
    });
});

describe('the sitemap', () => {
    it('has a page with its date and every photo on it, once', async () => {
        showPages(
            page('/', {
                blocks: [
                    {
                        blockType: 'gallery',
                        id: '1',
                        photos: [photo('zaak'), photo('oven')],
                    },
                ],
                photo: photo('zaak'),
                text: {
                    root: {
                        children: [{ type: 'upload', value: photo('deeg') }],
                        type: 'root',
                    },
                },
            }),
        );
        expect(await entry('/')).toEqual({
            images: ['zaak', 'oven', 'deeg'].map(photoAddress),
            lastModified: CHANGED,
            url: `${SITE}/`,
        });
    });

    it('has an article with its date and photo', async () => {
        readers.readArticles.mockResolvedValue([
            {
                address: '/kennisbank/deeg/',
                photo: photo('deeg'),
                titleLanguages: [],
                updatedAt: LATER,
            },
        ]);
        expect(await entry('/kennisbank/deeg/')).toMatchObject({
            images: [photoAddress('deeg')],
            lastModified: LATER,
        });
    });

    it('has a package with its date and photos', async () => {
        showMenu({
            packages: [
                samplePackage({
                    photo: photo('breed'),
                    squarePhoto: photo('vierkant'),
                }),
            ],
        });
        expect(await entry('/pakketten/samen/')).toMatchObject({
            images: ['breed', 'vierkant'].map(photoAddress),
            lastModified: CHANGED,
        });
    });

    it('has a dish with its date and photos', async () => {
        showMenu({
            dishes: [
                sampleDish('pizza', {
                    photo: photo('pizza'),
                    photos: [photo('pizza'), photo('punt')],
                    updatedAt: LATER,
                }),
            ],
        });
        expect(await entry('/gerecht/pizza/')).toMatchObject({
            images: ['pizza', 'punt'].map(photoAddress),
            lastModified: LATER,
        });
    });

    it('has a category with its date and photo', async () => {
        const category: Partial<Category> = {
            address: 'pizza',
            photo: photo('pizza'),
            titleLanguages: [],
            updatedAt: LATER,
        };
        showMenu({ categories: [category] });
        expect(await entry('/categorie/pizza/')).toMatchObject({
            images: [photoAddress('pizza')],
            lastModified: LATER,
        });
    });

    it('has a tag once, with the newest date of its dishes', async () => {
        const tags = [
            {
                address: 'pittig',
                id: 'pittig',
                name: 'Pittig',
                titleLanguages: [],
            },
        ];
        showMenu({
            dishes: [
                sampleDish('een', { tags, updatedAt: CHANGED }),
                sampleDish('twee', { tags, updatedAt: LATER }),
            ],
        });
        const all = await addresses();
        expect(
            all.filter((address) => address === '/kenmerk/pittig/'),
        ).toHaveLength(1);
        expect((await entry('/kenmerk/pittig/'))?.lastModified).toBe(LATER);
    });

    it('has the page with all packages, with its own photo', async () => {
        readers.readGlobal.mockResolvedValue({
            photoOfPackage: 'samen',
            updatedAt: LATER,
        });
        showMenu({ packages: [samplePackage({ photo: photo('breed') })] });
        expect(await entry('/pakketten/')).toMatchObject({
            images: [photoAddress('breed')],
            lastModified: LATER,
        });
    });

    it('has the page with all offers, renewed with its dishes', async () => {
        showMenu({
            dishes: [sampleDish('kapsalon', { updatedAt: LATER })],
            offers: [
                {
                    dishId: 'kapsalon',
                    endsAt: null,
                    priceCents: 765,
                    startsAt: null,
                    wasCents: 850,
                },
            ],
        });
        expect((await entry('/aanbiedingen/'))?.lastModified).toBe(LATER);
    });

    it('dates the default empty offers list from its source menu', async () => {
        showMenu({ dishes: [sampleDish('soep', { updatedAt: LATER })] });
        expect((await entry('/aanbiedingen/'))?.lastModified).toBe(LATER);
    });

    it('gives no date when there is none', async () => {
        expect((await entry('/pakketten/'))?.lastModified).toBeUndefined();
    });

    it.each([
        ['/winkelmandje/', 'cart'],
        ['/afrekenen/', 'checkout'],
        ['/account/', 'account-dashboard'],
        ['/menu-tv/', 'menu-board'],
    ])('leaves out %s', async (address, blockType) => {
        showPages(page('/contact/'), screen(address, blockType));
        expect(await addresses()).toEqual([
            '/contact/',
            '/pakketten/',
            '/aanbiedingen/',
        ]);
    });

    it('leaves out what the owner keeps out of Google', async () => {
        showPages(
            page('/contact/'),
            page('/bedankt/', { isOutOfGoogle: true }),
        );
        readers.readArticles.mockResolvedValue([
            { address: '/kennisbank/deeg/', isOutOfGoogle: true, photo: null },
        ]);
        expect(await addresses()).toEqual([
            '/contact/',
            '/pakketten/',
            '/aanbiedingen/',
        ]);
    });

    it('has a topic with its own search texts and an article in it', async () => {
        const topic = {
            address: 'deeg',
            id: '1',
            isOutOfGoogle: false,
            name: 'Deeg',
            searchDescription: '',
            searchTitle: 'Alles over deeg',
            titleLanguages: ['en', 'pl'],
        };
        showPages(
            page('/kennisbank/', {
                blocks: [{ blockType: 'knowledge-base', id: 'knowledge-base' }],
                titleLanguages: ['pl'],
            }),
        );
        readers.readTopics.mockResolvedValue([
            topic,
            { ...topic, address: 'gewoon', searchTitle: '' },
            { ...topic, address: 'verborgen', isOutOfGoogle: true },
            { ...topic, address: 'leeg', id: '2' },
        ]);
        readers.readArticles.mockResolvedValue([
            {
                address: '/kennisbank/rijzen/',
                isOutOfGoogle: false,
                photo: null,
                titleLanguages: [],
                topic: { id: '1' },
                updatedAt: LATER,
            },
        ]);
        const all = await addresses();
        expect(all.filter((address) => address.includes('?'))).toEqual([
            '/kennisbank/?onderwerp=deeg',
            '/pl/poradnik/?onderwerp=deeg',
        ]);
        expect((await entry('/kennisbank/?onderwerp=deeg'))?.lastModified).toBe(
            LATER,
        );
    });

    it('has a page in every language in which it has a name', async () => {
        showPages(page('/', { titleLanguages: ['en', 'ar'] }));
        readers.readArticles.mockResolvedValue([
            {
                address: '/kennisbank/deeg/',
                isOutOfGoogle: false,
                photo: null,
                titleLanguages: ['uk'],
                updatedAt: LATER,
            },
        ]);
        showMenu({
            categories: [
                { address: 'pizza', photo: null, titleLanguages: ['de'] },
            ],
            dishes: [
                sampleDish('kapsalon', {
                    tags: [
                        {
                            address: 'pittig',
                            id: 'pittig',
                            name: 'Pittig',
                            titleLanguages: ['tr'],
                        },
                    ],
                    titleLanguages: ['fa'],
                }),
            ],
            packages: [samplePackage({ titleLanguages: ['pl'] })],
        });
        readers.readFixedTitleLanguages.mockResolvedValue(['en']);
        expect(await addresses()).toEqual([
            '/',
            '/en',
            '/ar',
            '/pakketten/',
            '/en/deals/',
            '/aanbiedingen/',
            '/en/offers/',
            '/kennisbank/deeg/',
            '/uk/food-guide/deeg/',
            '/categorie/pizza/',
            '/de/kategorie/pizza/',
            '/kenmerk/pittig/',
            '/tr/etiket/pittig/',
            '/pakketten/samen/',
            '/pl/zestawy/samen/',
            '/gerecht/kapsalon/',
            '/fa/dish/kapsalon/',
        ]);
    });

    it('has the word of each language', async () => {
        showPages(
            page('/team/', {
                paths: { nl: '/team/', pl: '/zespol/' },
                titleLanguages: ['en', 'pl'],
            }),
        );
        showMenu({
            addresses: { current: { friet: { pl: 'frytki' } } },
            dishes: [sampleDish('friet', { titleLanguages: ['en', 'pl'] })],
        });
        expect(await addresses()).toEqual([
            '/team/',
            '/en/team/',
            '/pl/zespol/',
            '/pakketten/',
            '/aanbiedingen/',
            '/gerecht/friet/',
            '/en/dish/friet/',
            '/pl/danie/frytki/',
        ]);
    });

    it('leaves out a page behind a password', async () => {
        showPages(page('/besloten/', { needsPassword: true }));
        expect(await addresses()).toEqual(['/pakketten/', '/aanbiedingen/']);
    });

    it('leaves out a page that went away meanwhile', async () => {
        showPages(page('/weg/'));
        readers.readPage.mockResolvedValue(null);
        expect(await addresses()).toEqual(['/pakketten/', '/aanbiedingen/']);
    });

    it('leaves out a private address', async () => {
        showPages(page('/mijn-gegevens/'));
        expect(await addresses()).toEqual(['/pakketten/', '/aanbiedingen/']);
    });

    it('leaves out allergens, ingredients and diets', async () => {
        showMenu({
            terms: [{ address: 'gluten', id: 'gluten', kind: 'allergeen' }],
        });
        expect(await addresses()).toEqual(['/pakketten/', '/aanbiedingen/']);
    });

    it('writes an address that XML can hold', async () => {
        showPages(page('/', { photo: photo('kaas&ui') }));
        expect((await entry('/'))?.images).toEqual([
            photoAddress('kaas&amp;ui'),
        ]);
    });

    it('gives no half list when the menu does not answer', async () => {
        readers.readMenu.mockResolvedValue({
            code: 'not-reachable',
            values: {},
        });
        await expect(sitemap()).rejects.toThrow('The menu gave no answer');
    });
});
