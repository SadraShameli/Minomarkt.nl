import { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import {
    articlesAddress,
    articlesListOf,
    askedArticles,
    clearLabel,
    emptyAdvice,
} from '~/views/knowledge-base/list-address';

const ADDRESS = '/kennisbank/';
const cooking = { address: 'koken', id: '1', name: 'Koken' };
const together = { address: 'samen-eten', id: '2', name: 'Samen eten' };
const empty = { address: 'leeg', id: '3', name: 'Leeg' };
const topics = [cooking, together, empty];

function article(id: number, topic: typeof cooking | null = null) {
    return { id: String(id), topic };
}

const articles = [
    article(1, cooking),
    article(2, together),
    article(3, together),
    article(4, together),
    article(5),
    article(6, cooking),
    article(7),
];

function listFor(
    params: Parameters<typeof askedArticles>[0],
    found = articles,
) {
    return articlesListOf({
        allLabel: 'Alles',
        address: ADDRESS,
        articles,
        asked: askedArticles(params),
        found,
        topics,
    });
}

function idsOf({ articles: shown }: ReturnType<typeof listFor>): string[] {
    return shown.map(({ id }) => id);
}

describe('the address of the list of articles', () => {
    it('reads the parameters of today', () => {
        expect(
            askedArticles({
                _kb_category: 'koken',
                _kb_search: ' halal ',
                _paged: '2',
            }),
        ).toEqual({ page: 2, topic: 'koken', word: 'halal' });
        expect(askedArticles({ _kb_search: ['a', 'b'], _paged: '-1' })).toEqual(
            { page: 1, topic: '', word: '' },
        );
    });

    it('writes only what is chosen', () => {
        expect(articlesAddress(ADDRESS)).toBe(ADDRESS);
        expect(
            articlesAddress(ADDRESS, { page: 2, topic: 'koken', word: 'a b' }),
        ).toBe('/kennisbank/?_kb_search=a+b&_kb_category=koken&_paged=2');
    });
});

describe('the list of articles', () => {
    it('has five on a page, with a large one when the row is not full', () => {
        const first = listFor({});
        expect(idsOf(first)).toEqual(['1', '2', '3', '4', '5']);
        expect(first).toMatchObject({
            isFirstLarge: true,
            pages: [ADDRESS, `${ADDRESS}?_paged=2`],
            total: 7,
        });
        expect(idsOf(listFor({ _paged: '2' }))).toEqual(['6', '7']);
        expect(listFor({ _kb_category: 'samen-eten' }).isFirstLarge).toBe(
            false,
        );
    });

    it('shows the last page for a page that is too high', () => {
        const list = listFor({ _paged: '99' });
        expect(list.question.page).toBe(2);
        expect(idsOf(list)).toEqual(['6', '7']);
    });

    it('offers topics with articles, the largest first', () => {
        const { choices } = listFor({ _kb_category: 'koken' });
        expect(choices.map(({ isActive, label }) => [label, isActive])).toEqual(
            [
                ['Alles', false],
                ['Samen eten', false],
                ['Koken', true],
            ],
        );
        expect(choices[1]?.url).toBe(`${ADDRESS}?_kb_category=samen-eten`);
    });

    it('shows everything for a topic that nobody knows', () => {
        const list = listFor({ _kb_category: 'weg' });
        expect(list.total).toBe(7);
        expect(list.question.topic).toBe('');
        expect(list.choices[0]?.isActive).toBe(true);
    });

    it('is empty for a topic without articles', () => {
        const list = listFor({ _kb_category: 'leeg' });
        expect(list.total).toBe(0);
        expect(list.pages).toHaveLength(1);
        expect(list.question.topic).toBe('leeg');
    });

    it('turns off a topic that has nothing with the word', () => {
        const { choices } = listFor({ _kb_search: 'x' }, [article(1, cooking)]);
        expect(
            choices.map(({ isAvailable, label }) => [label, isAvailable]),
        ).toEqual([
            ['Alles', true],
            ['Samen eten', false],
            ['Koken', true],
        ]);
        expect(choices[2]?.url).toBe(
            `${ADDRESS}?_kb_search=x&_kb_category=koken`,
        );
    });

    it('says what helps when nothing is found', () => {
        const only = { page: 1, topic: '', word: 'x' };
        const both = { ...only, topic: 'koken' };
        const topic = { ...both, word: '' };
        expect([only, both, topic].map((question) =>
                emptyAdvice(
                    question,
                    translatorIn(Locale.Dutch, 'pages.articles'),
                ),
            )).toEqual([
            'Probeer een ander woord.',
            'Probeer een ander woord of wis de filters.',
            'Kies een ander filter.',
        ]);
        expect([only, both, topic].map((question) =>
                clearLabel(question, translatorIn(Locale.Dutch, 'common')),
            )).toEqual([
            'Wis zoekwoord',
            'Wis filters',
            'Wis filters',
        ]);
    });
});
