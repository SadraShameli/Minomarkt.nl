import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '~/app/internal/addresses/route';

const { readers } = vi.hoisted(() => ({
    readers: {
        readArticles: vi.fn(),
        readMenu: vi.fn(),
        readPageLinks: vi.fn(),
        readPages: vi.fn(),
        readSettings: vi.fn(),
    },
}));

vi.mock('next/server', () => ({ connection: () => Promise.resolve() }));
vi.mock('~/server/shop', () => ({
    readMenu: readers.readMenu,
    readSettings: readers.readSettings,
}));
vi.mock('~/server/content/articles', () => ({
    readArticles: readers.readArticles,
}));
vi.mock('~/server/content/page-links', () => ({
    readPageLinks: readers.readPageLinks,
}));
vi.mock('~/server/content/page-list', () => ({
    readPages: readers.readPages,
}));

const MENU = {
    categories: [{ address: 'kapsalon', id: 'c1' }],
    dishes: [
        {
            address: 'pizza-test',
            googleId: '501',
            id: 'd1',
            tags: [{ address: 'pittig', id: 't1', name: 'Pittig' }],
        },
        { address: 'nieuw', googleId: 'prod_2', id: 'd2', tags: [] },
    ],
    packages: [{ address: 'familiebox', googleId: '601', id: 'p1' }],
    terms: [{ address: 'melk', id: 'a1', kind: 'allergen' }],
};

function record(address: string) {
    return { address, id: '1', name: 'Naam' };
}

beforeEach(() => {
    readers.readArticles.mockResolvedValue([
        { address: '/kennisbank/lahmacun/', readsQuery: false },
    ]);
    readers.readMenu.mockResolvedValue(MENU);
    readers.readPageLinks.mockResolvedValue({
        welcome: record('/hallo/'),
    });
    readers.readSettings.mockResolvedValue({
        ordering: { cartDays: 3, cartDaysAccount: 9 },
        welcome: { enabled: true },
    });
    readers.readPages.mockResolvedValue([
        { address: '/', readsQuery: false },
        { address: '/contact/' },
    ]);
});

async function read(): Promise<unknown> {
    return (await GET()).json();
}

describe('all addresses of the site', () => {
    it('are there for every kind of page', async () => {
        expect(await read()).toEqual({
            live: [
                '/pakketten/',
                '/',
                '/contact/',
                '/kennisbank/lahmacun/',
                '/categorie/kapsalon/',
                '/gerecht/pizza-test/',
                '/gerecht/nieuw/',
                '/pakketten/familiebox/',
                '/kenmerk/pittig/',
                '/allergeen/melk/',
            ],
            local: [],
            welcome: {
                address: '/hallo/',
                days: { cartDays: 3, cartDaysAccount: 9 },
            },
            withAnyQuery: ['/', '/kennisbank/lahmacun/'],
        });
    });

    it('leave out of the kept ones what reads a query or needs a word', async () => {
        readers.readArticles.mockResolvedValue([]);
        readers.readPages.mockResolvedValue([
            { address: '/producten/', readsQuery: true },
            { address: '/besloten/', needsPassword: true, readsQuery: false },
            {
                address: '/team/',
                paths: { nl: '/team/', pl: '/zespol/' },
                readsQuery: false,
            },
        ]);
        expect(await read()).toMatchObject({
            withAnyQuery: ['/team/', '/zespol/'],
        });
    });

    it('have the words of every language', async () => {
        readers.readMenu.mockResolvedValue({
            ...MENU,
            addresses: {
                current: { a1: { en: 'milk' }, d1: { pl: 'pizza-probna' } },
            },
        });
        readers.readPages.mockResolvedValue([
            {
                address: '/team/',
                paths: { nl: '/team/', pl: '/zespol/' },
            },
        ]);
        expect(await read()).toMatchObject({
            local: [
                ['/team/', { pl: '/zespol/' }],
                ['/gerecht/pizza-test/', { pl: '/gerecht/pizza-probna/' }],
                ['/allergeen/melk/', { en: '/allergeen/milk/' }],
            ],
        });
    });

    it('name no welcome page while the offer is off', async () => {
        readers.readSettings.mockResolvedValue({
            ordering: { cartDays: 3, cartDaysAccount: 9 },
            welcome: { enabled: false },
        });
        expect(await read()).toMatchObject({ welcome: null });
    });

    it('are not given when the shop does not answer', async () => {
        readers.readMenu.mockResolvedValue({ code: 'busy', values: {} });
        expect((await GET()).status).toBe(503);
    });
});
