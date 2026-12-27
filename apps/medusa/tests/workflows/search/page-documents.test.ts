import { sentAddress } from '@minomarkt/medusa/tests/sent-request';
import { Locale } from '@minomarkt/shared/values/locale';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readPageDocuments } from '~/workflows/search/page-documents';

vi.mock('~/environment', () => ({
    readEnvironment: () => ({
        SITE_KEY: 'invented-site-key',
        SITE_URL: 'http://site.example.test',
    }),
}));

const ask = vi.fn<typeof fetch>();

const article = {
    id: '7',
    group: 'articles',
    title: 'Hoe bewaar je hummus?',
    summary: '',
    text: 'Zet hummus in de koelkast.',
    topics: ['Tips', 'Bewaren'],
    address: '/kennisbank/hummus-bewaren/',
    image: null,
};

beforeEach(() => {
    ask.mockReset();
    vi.stubGlobal('fetch', ask);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('the documents of pages and articles', () => {
    it('are made from the records of the site', async () => {
        ask.mockResolvedValue(Response.json([article]));
        await expect(readPageDocuments()).resolves.toEqual([
            {
                id: 'page:7',
                group: 'articles',
                groupTitle: 'Kennisbank',
                title: 'Hoe bewaar je hummus?',
                dishName: '',
                titleWords: [],
                excerpt: 'Zet hummus in de koelkast.',
                excerptWords: [],
                content: 'Zet hummus in de koelkast.',
                categories: ['Bewaren', 'Tips'],
                categoryWords: [],
                url: '/kennisbank/hummus-bewaren/',
                image: null,
                weight: 1.5,
                salesRank: null,
            },
        ]);
        const request = ask.mock.calls[0]?.[1];
        expect(sentAddress(ask)).toBe(
            'http://site.example.test/internal/search-pages',
        );
        expect(request?.headers).toEqual({
            'x-next-intl-locale': 'nl',
            'x-site-key': 'invented-site-key',
        });
    });

    it('are asked in the language of the list', async () => {
        ask.mockResolvedValue(Response.json([article]));
        const [document] = await readPageDocuments(Locale.Polish);
        expect(document?.groupTitle).toBe('Warto wiedzieć');
        expect(ask.mock.calls[0]?.[1]?.headers).toMatchObject({
            'x-next-intl-locale': 'pl',
        });
    });

    it.each([
        [
            'refuses',
            () => ask.mockResolvedValue(new Response('', { status: 404 })),
        ],
        ['is away', () => ask.mockRejectedValue(new Error('No answer'))],
        ['says nonsense', () => ask.mockResolvedValue(Response.json([{}]))],
    ])('stop with an error when the site %s', async (_name, prepare) => {
        prepare();
        await expect(readPageDocuments()).rejects.toThrow();
    });
});
