import { ListGroup } from '@minomarkt/shared/shapes/search';
import { describe, expect, it } from 'vitest';

import {
    askedSearch,
    countText,
    groupsInOrder,
    pageOf,
    searchAddress,
} from '~/features/search/page/search-address';

const NUMBERS = Array.from({ length: 40 }, (_, index) => index + 1);

describe('the address of a search', () => {
    it('is read as the current shop writes it', () => {
        expect(
            askedSearch({ _paged: '2', _site_type: 'product', s: ' pizza ' }),
        ).toEqual({ group: ListGroup.Dishes, page: 2, word: 'pizza' });
    });

    it.each([
        ['mino_bundle', ListGroup.Packages],
        ['mino_knowledge_base', ListGroup.Articles],
        ['page', ListGroup.Pages],
        ['onbekend', null],
    ])('knows the kind %s', (kind, group) => {
        expect(askedSearch({ _site_type: kind, s: 'kip' }).group).toBe(group);
    });

    it.each(['0', '-3', '1.5', 'x', ''])('takes page 1 for "%s"', (page) => {
        expect(askedSearch({ _paged: page }).page).toBe(1);
    });

    it('takes the first of double parameters and cuts a long word', () => {
        const { word } = askedSearch({ s: ['a'.repeat(120), 'b'] });
        expect(word).toBe('a'.repeat(100));
    });

    it('is written back the same way', () => {
        expect(searchAddress({ word: 'döner & kip' })).toBe(
            '/?s=d%C3%B6ner+%26+kip',
        );
        expect(
            searchAddress({ group: ListGroup.Pages, page: 3, word: 'kip' }),
        ).toBe('/?s=kip&_site_type=page&_paged=3');
    });
});

describe('the order of the kinds', () => {
    const counts = { articles: 0, bundles: 1, pages: 2, products: 5 };

    it('is that of the shop, without empty ones', () => {
        expect(groupsInOrder(counts, ['Over ons'], 'kip')).toEqual([
            ListGroup.Dishes,
            ListGroup.Packages,
            ListGroup.Pages,
        ]);
    });

    it('starts with the pages when one has exactly that name', () => {
        expect(groupsInOrder(counts, ['Catering'], 'catering')[0]).toBe(
            ListGroup.Pages,
        );
    });
});

describe('one page of results', () => {
    it('fills the rows of four with the neighbours', () => {
        const { early, late, page, pages, shown } = pageOf(NUMBERS, 2, 15);
        expect([page, pages]).toEqual([2, 3]);
        expect(early).toEqual([13, 14, 15]);
        expect(shown).toEqual(NUMBERS.slice(15, 30));
        expect(late).toEqual([29, 30]);
    });

    it('starts and ends whole on the first and the last page', () => {
        expect(pageOf(NUMBERS, 1, 15)).toMatchObject({
            early: [],
            late: [13, 14, 15],
        });
        expect(pageOf(NUMBERS, 3, 15).late).toEqual([]);
    });

    it('opens the last page for page 9 of 3', () => {
        expect(pageOf(NUMBERS, 9, 15).page).toBe(3);
        expect(pageOf([], 9, 15)).toMatchObject({ page: 1, shown: [] });
    });
});

it.each([
    [0, 'Geen resultaten voor “kip”'],
    [1, '1 resultaat voor “kip”'],
    [24, '24 resultaten voor “kip”'],
])('tells %i results in words', (count, text) => {
    expect(countText(count, 'kip')).toBe(text);
});
