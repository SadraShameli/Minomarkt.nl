import type * as React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as z from 'zod';

import {
    ContentPage,
    describeContentPage,
    OpenPageView,
} from '~/views/content-page';

import { blockOf, NO_SEARCH, openPage, textOf } from './page';

const { door, notFound, readOpenedPage, readSettings } = vi.hoisted(() => ({
    door: {
        readPage: vi.fn(),
        readPageLinks: vi.fn(),
        readSite: vi.fn(),
        readTopics: vi.fn(),
    },
    notFound: vi.fn(),
    readOpenedPage: vi.fn(),
    readSettings: vi.fn(),
}));

vi.mock('next/navigation', () => ({ notFound }));
vi.mock('react', async (load) => ({
    ...(await load<typeof React>()),
    cache: <Work,>(work: Work) => work,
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
vi.mock('~/server/page-password', () => ({ readOpenedPage }));
vi.mock('~/server/shop', () => ({ readSettings }));
vi.mock('~/views/block-boundary', () => ({ BlockBoundary: 'boundary' }));
vi.mock('~/views/page-records', () => ({ PageRecords: 'page-records' }));
vi.mock('~/views/password/password-view', () => ({
    PasswordView: 'password-view',
}));
vi.mock('~/views/index', () => ({
    pickView: () => 'plain',
    VIEWS: { plain: 'plain-view' },
}));

const CLOSED = { ...openPage({ title: 'Besloten' }), needsPassword: true };

const Shown = z.object({
    props: z.object({
        children: z.tuple([z.object({ type: z.unknown() })], z.unknown()),
    }),
});

function shownIn(element: unknown): unknown {
    return Shown.parse(element).props.children[0].type;
}

beforeEach(() => {
    vi.resetAllMocks();
    notFound.mockImplementation(() => {
        throw new Error('NOT_FOUND');
    });
    door.readPageLinks.mockResolvedValue({});
    door.readSite.mockResolvedValue({ icon: null, socialPhoto: null });
    readSettings.mockResolvedValue({ code: 'busy', values: {} });
});

describe('a page of Payload', () => {
    const show = () => ContentPage({ address: '/x/', searchParams: NO_SEARCH });

    it('shows the missing page at the address of the proxy', async () => {
        await ContentPage({ address: '/~/', searchParams: NO_SEARCH });
        expect(door.readPage).not.toHaveBeenCalled();
        expect(notFound).not.toHaveBeenCalled();
    });

    it('is not found before anything is shown', async () => {
        door.readPage.mockResolvedValue(null);
        await expect(show()).rejects.toThrow('NOT_FOUND');
    });

    it('asks the password, and opens for who gave it', async () => {
        door.readPage.mockResolvedValue(CLOSED);
        readOpenedPage.mockResolvedValue(null);
        expect(shownIn(await show())).toBe('password-view');
        readOpenedPage.mockResolvedValue(openPage());
        expect(shownIn(await show())).toBe(OpenPageView);
    });

    it('asks no cookie for an ordinary page', async () => {
        door.readPage.mockResolvedValue(openPage());
        expect(shownIn(await show())).toBe(OpenPageView);
        expect(readOpenedPage).not.toHaveBeenCalled();
    });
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
        };
        const ask = (parameters: Record<string, string>) =>
            describeContentPage('/kennisbank/', Promise.resolve(parameters));

        beforeEach(() => {
            door.readPage.mockResolvedValue(LIST);
            door.readTopics.mockResolvedValue([TOPIC]);
        });

        it('is what the topic says, at its own address', async () => {
            expect(await ask({ _kb_category: 'halal' })).toMatchObject({
                alternates: {
                    canonical:
                        'https://shop.example.test/kennisbank/?_kb_category=halal',
                },
                description: 'Alles over halal',
                title: { absolute: 'Halal eten' },
            });
        });

        it('is noindex when the owner says so', async () => {
            door.readTopics.mockResolvedValue([
                { ...TOPIC, isOutOfGoogle: true },
            ]);
            const { robots } = await ask({ _kb_category: 'halal' });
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
            expect(await ask({ _kb_category: asked })).toMatchObject({
                alternates: {
                    canonical: 'https://shop.example.test/kennisbank/',
                },
                title: { absolute: 'Alle artikelen' },
            });
        });
    });

    it('is only the name of a closed page', async () => {
        door.readPage.mockResolvedValue(CLOSED);
        readOpenedPage.mockResolvedValue(openPage());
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
        ['knowledge-base', 'https://shop.example.test/ons-verhaal/?_paged=2'],
        ['counter', 'https://shop.example.test/ons-verhaal/'],
    ])('names the second page only of a list: %s', async (slug, canonical) => {
        door.readPage.mockResolvedValue(openPage({ blocks: [blockOf(slug)] }));
        const { alternates } = await describeContentPage(
            '/ons-verhaal/',
            Promise.resolve({ _paged: '2' }),
        );
        expect(alternates?.canonical).toBe(canonical);
    });
});
