import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { OpenPage } from '~/server/content/pages';
import { ArticleRecords, PageRecords } from '~/views/page-records';

import { facts } from '../features/findability/structured-data/facts';
import { blockOf, openPage, textOf } from './page';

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
vi.mock('~/server/content/page-links', async (original) => ({
    ...(await original<object>()),
    readPageLinks: door.readPageLinks,
}));
vi.mock('~/server/content/pages', () => door);
vi.mock('~/server/content/questions', () => door);
vi.mock('~/server/content/search-pages', () => door);
vi.mock('~/server/content/site', () => door);
vi.mock('~/server/shop', () => shop);

interface Shown {
    readonly nodes: readonly (null | Readonly<Record<string, unknown>>)[];
}

const LINKS = {
    about: { address: '/over-ons/', id: 'about', name: 'Over ons' },
    articles: { address: '/kennisbank/', id: 'articles', name: 'Kennisbank' },
    bread: { address: '/turks-brood/', id: 'bread', name: 'Brood' },
    butcher: { address: '/halal-slager/', id: 'butcher', name: 'Slager' },
    catering: { address: '/catering/', id: 'catering', name: 'Catering' },
    contact: { address: '/contact/', id: 'contact', name: 'Contact' },
    order: { address: '/producten/', id: 'order', name: 'Eten bestellen' },
    parcels: { address: '/pakketpunt/', id: 'parcels', name: 'Pakketpunt' },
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

function recordsOf(changes: Partial<OpenPage>) {
    const page = openPage(changes);
    door.readPage.mockResolvedValue(page);
    return PageRecords({ address: page.address });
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
        ['about', [], ['Restaurant', 'AboutPage']],
        ['1', ['catering'], ['Restaurant', 'Service']],
        ['2', ['contact'], ['Restaurant', 'ContactPage']],
        ['plain', [], ['Restaurant']],
        ['shop', [], ['GroceryStore']],
        ['butcher', [], ['GroceryStore']],
        ['bread', [], ['GroceryStore']],
        ['parcels', [], ['GroceryStore']],
    ])('fit the page %s with the blocks %j', async (id, slugs, own) => {
        const blocks = slugs.map((slug) =>
            blockOf(slug, { questions: { isShown: false } }),
        );
        expect(typesOf(await recordsOf({ blocks, id }))).toEqual([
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

    it.each(['catering', 'contact'])(
        'have the questions of the page %s',
        async (slug) => {
            const { id: _, ...questions } = QUESTIONS;
            const block = blockOf(slug, {
                questions: { ...questions, isShown: true },
            });
            expect(typesOf(await recordsOf({ blocks: [block] }))).toContain(
                'FAQPage',
            );
        },
    );

    it('leave the list and the breadcrumb to the order page', async () => {
        const blocks = [blockOf('product-overview')];
        expect(typesOf(await recordsOf({ blocks, id: 'order' }))).toEqual([
            'Organization',
            'WebSite',
        ]);
    });

    it.each(['account-dashboard', 'cart', 'checkout', 'menu-board'])(
        'are not there for %s',
        async (slug) => {
            expect(await recordsOf({ blocks: [blockOf(slug)] })).toBeNull();
        },
    );

    it('are not there for a page with a password', async () => {
        door.readPage.mockResolvedValue({ ...openPage(), needsPassword: true });
        expect(await PageRecords({ address: '/x/' })).toBeNull();
    });

    it('fail loud when the shop gives no answer', async () => {
        shop.readStatus.mockResolvedValue({ code: 'busy', values: {} });
        await expect(recordsOf({})).rejects.toThrow('busy');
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
                    isOutOfGoogle: false,
                    photo: null,
                    searchDescription: '',
                    searchTitle: '',
                    summary: 'Over halal.',
                    text: textOf('Een tekst'),
                    title: 'Wat is halal?',
                    titleLanguages: [],
                    topic: null,
                    updatedAt: '2027-01-03T09:00:00.000Z',
                    wordCount: 2,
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
