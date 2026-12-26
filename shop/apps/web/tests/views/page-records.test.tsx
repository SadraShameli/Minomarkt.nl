import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { OpenPage } from '~/server/content';
import { ArticleRecords, PageRecords } from '~/views/page-records';

import { facts, SITE } from '../features/findability/structured-data/facts';
import { blockOf, NO_SEARCH, openPage, textOf } from './page';

const { door, shop } = vi.hoisted(() => ({
    door: {
        readPage: vi.fn(),
        readPageLinks: vi.fn(),
        readQuestions: vi.fn(),
        readSite: vi.fn(),
    },
    shop: { readMenu: vi.fn(), readSettings: vi.fn(), readStatus: vi.fn() },
}));

vi.mock('~/environment', () => ({
    environment: { SITE_ADDRESS: 'https://shop.example.test' },
}));
vi.mock('~/server/content', () => door);
vi.mock('~/server/shop', () => shop);

interface Shown {
    readonly nodes: readonly (null | Readonly<Record<string, unknown>>)[];
}

const LINKS = {
    about: { address: '/over-ons/', id: 'about', name: 'Over ons' },
    articles: { address: '/kennisbank/', id: 'articles', name: 'Kennisbank' },
    catering: { address: '/catering/', id: 'catering', name: 'Catering' },
    contact: { address: '/contact/', id: 'contact', name: 'Contact' },
    order: { address: '/producten/', id: 'order', name: 'Eten bestellen' },
    privacy: { address: '/privacybeleid/', id: 'privacy', name: 'Privacy' },
    shop: { address: '/winkel/', id: 'shop', name: 'Winkel' },
};

const QUESTIONS = blockOf('accordion', {
    groups: [],
    items: [{ answer: textOf('Ja.'), id: 'a', question: 'Is het halal?' }],
    questions: [],
    useQuestions: false,
});

function nodesOf(element: null | ReactElement<Shown>) {
    return (element?.props.nodes ?? []).filter((node) => node !== null);
}

function typesOf(element: null | ReactElement<Shown>): unknown[] {
    return nodesOf(element).map((node) => node['@type']);
}

function recordsOf(changes: Partial<OpenPage>, searchParams = NO_SEARCH) {
    const page = openPage(changes);
    door.readPage.mockResolvedValue(page);
    return PageRecords({ address: page.address, searchParams });
}

beforeEach(() => {
    vi.resetAllMocks();
    door.readPageLinks.mockResolvedValue(LINKS);
    door.readQuestions.mockResolvedValue([]);
    door.readSite.mockResolvedValue({ icon: null, socialPhoto: null });
    shop.readMenu.mockResolvedValue({ code: 'busy', values: {} });
    shop.readSettings.mockResolvedValue(facts.settings);
    shop.readStatus.mockResolvedValue(facts.status);
});

describe('the records of a page', () => {
    it.each([
        ['about', ['Restaurant', 'AboutPage']],
        ['catering', ['Restaurant', 'Service']],
        ['contact', ['Restaurant', 'ContactPage']],
        ['plain', ['Restaurant']],
        ['shop', ['GroceryStore']],
    ])('fit the page %s', async (id, own) => {
        expect(typesOf(await recordsOf({ id }))).toEqual([
            'Organization',
            'WebSite',
            ...own,
            'BreadcrumbList',
        ]);
    });

    it('have no breadcrumb at home', async () => {
        expect(typesOf(await recordsOf({ address: '/' }))).toEqual([
            'Organization',
            'WebSite',
            'Restaurant',
        ]);
    });

    it('have the questions on the page, but not the folds of a legal text', async () => {
        const blocks = [QUESTIONS];
        const shown = nodesOf(await recordsOf({ blocks }));
        expect(shown).toContainEqual(
            expect.objectContaining({
                '@type': 'FAQPage',
                mainEntity: [
                    expect.objectContaining({ name: 'Is het halal?' }),
                ],
            }),
        );
        expect(
            typesOf(await recordsOf({ blocks, id: 'privacy' })),
        ).not.toContain('FAQPage');
    });

    it('list the dishes of the order page only without filters', async () => {
        shop.readMenu.mockResolvedValue({
            categories: [],
            dishes: [
                {
                    address: 'pizza',
                    categoryIds: [],
                    hiddenFromList: false,
                    id: '1',
                    name: 'Pizza',
                },
            ],
        });
        const order = {
            address: '/producten/',
            blocks: [blockOf('product-overview')],
            id: 'order',
        };
        expect(nodesOf(await recordsOf(order))).toContainEqual(
            expect.objectContaining({
                '@type': 'CollectionPage',
                mainEntity: expect.objectContaining({
                    itemListElement: [
                        expect.objectContaining({
                            url: `${SITE}/product/pizza/`,
                        }),
                    ],
                }),
            }),
        );
        const filtered = Promise.resolve({ _product_search: 'soep' });
        expect(typesOf(await recordsOf(order, filtered))).not.toContain(
            'CollectionPage',
        );
    });

    it.each(['account-dashboard', 'cart', 'checkout', 'menu-board'])(
        'are not there for %s',
        async (slug) => {
            expect(await recordsOf({ blocks: [blockOf(slug)] })).toBeNull();
        },
    );

    it('are not there for a page with a password', async () => {
        door.readPage.mockResolvedValue({ ...openPage(), needsPassword: true });
        expect(
            await PageRecords({ address: '/x/', searchParams: NO_SEARCH }),
        ).toBeNull();
    });

    it('stay away when the shop gives no answer', async () => {
        shop.readStatus.mockResolvedValue({ code: 'busy', values: {} });
        expect(await recordsOf({})).toBeNull();
    });
});

describe('the records of an article', () => {
    it('are the article and its place under the articles page', async () => {
        const shown = nodesOf(
            await ArticleRecords({
                article: {
                    address: '/kennisbank/halal/',
                    date: '2027-01-02T09:00:00.000Z',
                    id: '1',
                    photo: null,
                    searchDescription: '',
                    searchTitle: '',
                    summary: 'Over halal.',
                    text: textOf('Een tekst'),
                    title: 'Wat is halal?',
                    topic: null,
                    updatedAt: '2027-01-03T09:00:00.000Z',
                },
            }),
        );
        expect(shown.map((node) => node['@type'])).toEqual([
            'Organization',
            'WebSite',
            'Article',
            'BreadcrumbList',
        ]);
        expect(shown.at(-1)).toMatchObject({
            itemListElement: [
                { name: 'Home' },
                { name: 'Kennisbank' },
                { name: 'Wat is halal?' },
            ],
        });
    });
});
