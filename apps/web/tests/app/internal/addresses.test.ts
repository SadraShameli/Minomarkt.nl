import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET, POST } from '~/app/internal/addresses/route';

const { noteUnknownAddress, readers } = vi.hoisted(() => ({
    noteUnknownAddress: vi.fn(),
    readers: {
        readAddressesOfOldRecords: vi.fn(),
        readArticles: vi.fn(),
        readMenu: vi.fn(),
        readPageLinks: vi.fn(),
        readPages: vi.fn(),
        readRedirects: vi.fn(),
        readSettings: vi.fn(),
    },
}));

vi.mock('next/server', () => ({ connection: () => Promise.resolve() }));
vi.mock('~/environment', () => ({
    environment: { SITE_ADDRESS: 'https://shop.example.test' },
}));
vi.mock('~/server/shop', () => ({
    readMenu: readers.readMenu,
    readSettings: readers.readSettings,
}));
vi.mock('~/server/content', () => ({
    noteUnknownAddress,
    readAddressesOfOldRecords: readers.readAddressesOfOldRecords,
    readArticles: readers.readArticles,
    readPageLinks: readers.readPageLinks,
    readPages: readers.readPages,
    readRedirects: readers.readRedirects,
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
    readers.readAddressesOfOldRecords.mockResolvedValue(
        new Map([[12, '/contact/']]),
    );
    readers.readArticles.mockResolvedValue([
        { address: '/kennisbank/lahmacun/' },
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
        { address: '/' },
        { address: '/contact/' },
    ]);
    readers.readRedirects.mockResolvedValue([]);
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
                '/product-category/kapsalon/',
                '/product/pizza-test/',
                '/product/nieuw/',
                '/pakketten/familiebox/',
                '/product-tag/pittig/',
                '/allergen/melk/',
            ],
            oldNumbers: [
                [501, '/product/pizza-test/'],
                [601, '/pakketten/familiebox/'],
                [12, '/contact/'],
            ],
            redirects: [],
            removed: [],
            temporary: [],
            welcome: {
                address: '/hallo/',
                days: { cartDays: 3, cartDaysAccount: 9 },
            },
        });
    });

    it('name no welcome page while the offer is off', async () => {
        readers.readSettings.mockResolvedValue({
            ordering: { cartDays: 3, cartDaysAccount: 9 },
            welcome: { enabled: false },
        });
        expect(await read()).toMatchObject({ welcome: null });
    });

    it.each([
        [{ address: '/contact/#bezoek', type: 'address' }, '/contact/#bezoek'],
        [
            { address: 'https://shop.example.test/menu/?a=1', type: 'address' },
            '/menu/?a=1',
        ],
        [
            { address: 'https://other.example.test/', type: 'address' },
            'https://other.example.test/',
        ],
        [
            {
                collection: 'pages',
                record: record('/contact/'),
                type: 'content',
            },
            '/contact/',
        ],
        [
            { collection: 'topics', record: record('halal'), type: 'content' },
            '/kennisbank/?_kb_category=halal',
        ],
        [{ collection: null, record: null, type: 'content' }, null],
        [{ id: 'd1', kind: 'dish', type: 'shop' }, '/product/pizza-test/'],
        [{ id: 't1', kind: 'tag', type: 'shop' }, '/product-tag/pittig/'],
        [{ id: 'a1', kind: 'term', type: 'shop' }, '/allergen/melk/'],
        [{ id: 'weg', kind: 'category', type: 'shop' }, null],
    ])('know where %o is now', async (goal, address) => {
        readers.readRedirects.mockResolvedValue([
            { from: '/oud/', goal, madeBy: 'owner' },
        ]);
        expect(await read()).toMatchObject({
            redirects: [['/oud/', address]],
        });
    });

    it('name what is temporary, and what is gone for good', async () => {
        const row = {
            goal: { address: '/', type: 'address' },
            madeBy: 'owner',
        };
        readers.readRedirects.mockResolvedValue([
            { ...row, from: '/actie/', isTemporary: true },
            {
                from: '/voorbij/',
                goal: { type: 'gone' },
                isTemporary: false,
                madeBy: 'owner',
            },
        ]);
        expect(await read()).toMatchObject({
            redirects: [['/actie/', '/']],
            removed: ['/voorbij/'],
            temporary: ['/actie/'],
        });
    });

    it('are not given when the shop does not answer', async () => {
        readers.readMenu.mockResolvedValue({ code: 'busy', values: {} });
        expect((await GET()).status).toBe(503);
    });
});

describe('an unknown address', () => {
    function tell(body: unknown): Promise<Response> {
        return POST(
            new Request('http://site.example.test/internal/addresses', {
                body: JSON.stringify(body),
                method: 'POST',
            }),
        );
    }

    it('is kept', async () => {
        expect((await tell({ address: '/weg/' })).status).toBe(204);
        expect(noteUnknownAddress).toHaveBeenCalledExactlyOnceWith('/weg/');
    });

    it.each([{}, { address: 'weg' }, { address: `/${'a'.repeat(300)}` }])(
        'is refused: %o',
        async (body) => {
            noteUnknownAddress.mockClear();
            expect((await tell(body)).status).toBe(400);
            expect(noteUnknownAddress).not.toHaveBeenCalled();
        },
    );
});
