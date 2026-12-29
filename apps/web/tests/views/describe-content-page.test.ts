import type * as React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { describeContentPage } from '~/views/describe-content-page';

import { blockOf, NO_SEARCH, openPage, textOf } from './page';

const { door, readSettings } = vi.hoisted(() => ({
    door: {
        readArticles: vi.fn(),
        readPage: vi.fn(),
        readPageLinks: vi.fn(),
        readSite: vi.fn(),
        readTopics: vi.fn(),
    },
    readSettings: vi.fn(),
}));

vi.mock('react', async (load) => ({
    ...(await load<typeof React>()),
    cache: <Work>(work: Work) => work,
}));
vi.mock('~/environment', () => ({
    environment: { SITE_ADDRESS: 'https://shop.example.test' },
}));
vi.mock('~/server/content/articles', () => door);
vi.mock('~/server/content/menus', () => door);
vi.mock('~/server/content/page-links', () => door);
vi.mock('~/server/content/pages', () => door);
vi.mock('~/server/content/search-pages', () => door);
vi.mock('~/server/content/site', () => door);
vi.mock('~/server/shop', () => ({ readSettings }));

const CLOSED = { ...openPage({ title: 'Besloten' }), needsPassword: true };

beforeEach(() => {
    vi.resetAllMocks();
    door.readArticles.mockResolvedValue([]);
    door.readTopics.mockResolvedValue([]);
    door.readPageLinks.mockResolvedValue({});
    door.readSite.mockResolvedValue({ icon: null, socialPhoto: null });
    readSettings.mockResolvedValue({ code: 'busy', values: {} });
});

describe('what Google reads', () => {
    it('is the text of the page and its blocks', async () => {
        door.readPage.mockResolvedValue(
            openPage({
                blocks: [
                    blockOf('counter', { text: 'en een blok' }),
                    blockOf('split-content', { text: textOf('en nog een') }),
                ],
                text: textOf('Een tekst'),
            }),
        );
        const { description } = await describeContentPage(
            '/ons-verhaal/',
            NO_SEARCH,
        );
        expect(description).toBe('Een tekst en een blok en nog een');
    });

    it('is also the text of the parts that are shown', async () => {
        const block = blockOf('contact', {
            button: { address: '/x/', text: 'Knop' },
            form: { isShown: false, text: 'verborgen' },
            text: 'Bel ons',
            visit: { isShown: true, text: textOf('of kom langs') },
        });
        door.readPage.mockResolvedValue(openPage({ blocks: [block] }));
        const { description } = await describeContentPage('/x/', NO_SEARCH);
        expect(description).toBe('Bel ons of kom langs');
    });

    describe('at a topic of the articles', () => {
        const LIST = openPage({
            address: '/kennisbank/',
            blocks: [blockOf('knowledge-base')],
            searchTitle: 'Alle artikelen',
        });
        const TOPIC = {
            address: 'halal',
            id: '1',
            isOutOfGoogle: false,
            name: 'Halal',
            searchDescription: 'Alles over halal',
            searchTitle: 'Halal eten',
            titleLanguages: [],
        };
        const ask = (parameters: Record<string, string>) =>
            describeContentPage('/kennisbank/', Promise.resolve(parameters));

        beforeEach(() => {
            door.readPage.mockResolvedValue(LIST);
            door.readTopics.mockResolvedValue([TOPIC]);
        });

        it('is what the topic says, at its own address', async () => {
            expect(await ask({ onderwerp: 'halal' })).toMatchObject({
                alternates: {
                    canonical:
                        'https://shop.example.test/kennisbank/?onderwerp=halal',
                },
                description: 'Alles over halal',
                title: { absolute: 'Halal eten' },
            });
        });

        it('is noindex when the owner says so', async () => {
            door.readTopics.mockResolvedValue([
                { ...TOPIC, isOutOfGoogle: true },
            ]);
            const { robots } = await ask({ onderwerp: 'halal' });
            expect(robots).toMatchObject({ index: false });
        });

        it.each([
            ['an unknown topic', [TOPIC], 'niets'],
            [
                'a topic without search texts',
                [{ ...TOPIC, searchDescription: '', searchTitle: '' }],
                'halal',
            ],
        ])('stays that of the list for %s', async (_name, topics, asked) => {
            door.readTopics.mockResolvedValue(topics);
            expect(await ask({ onderwerp: asked })).toMatchObject({
                alternates: {
                    canonical: 'https://shop.example.test/kennisbank/',
                },
                title: { absolute: 'Alle artikelen' },
            });
        });
    });

    it('is only the name of a closed page', async () => {
        door.readPage.mockResolvedValue(CLOSED);
        const metadata = await describeContentPage('/x/', NO_SEARCH);
        expect(metadata.robots).toEqual({ follow: false, index: false });
        expect(metadata.description).toBeUndefined();
    });

    it('leaves the menu board out of the search results', async () => {
        door.readPage.mockResolvedValue(
            openPage({ blocks: [blockOf('menu-board')] }),
        );
        const { robots } = await describeContentPage('/menu-tv/', NO_SEARCH);
        expect(robots).toMatchObject({ index: false });
    });

    it.each([
        ['knowledge-base', '2', '?pagina=2'],
        ['knowledge-base', '999', '?pagina=2'],
        ['counter', '2', ''],
    ])(
        'names a later page only of a list: %s, %s',
        async (slug, asked, own) => {
            door.readArticles.mockResolvedValue(
                Array.from({ length: 6 }, () => ({ topic: null })),
            );
            door.readPage.mockResolvedValue(
                openPage({ blocks: [blockOf(slug)] }),
            );
            const { alternates } = await describeContentPage(
                '/ons-verhaal/',
                Promise.resolve({ pagina: asked }),
            );
            expect(alternates?.canonical).toBe(
                `https://shop.example.test/ons-verhaal/${own}`,
            );
        },
    );
});
