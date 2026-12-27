import { ListGroup } from '@minomarkt/shared/shapes/search';
import { describe, expect, it } from 'vitest';

import {
    askedSearch,
    groupsInOrder,
    pageOf,
    searchAddress,
} from '~/features/search/page/search-address';

const NUMBERS = Array.from({ length: 40 }, (_, index) => index + 1);

describe('the address of a search', () => {
    it('is read with its kind, page and word', () => {
        expect(
            askedSearch({ pagina: '2', soort: 'gerecht', zoek: ' pizza ' }),
        ).toEqual({ group: ListGroup.Dishes, page: 2, word: 'pizza' });
    });

    it.each([
        ['pakket', ListGroup.Packages],
        ['artikel', ListGroup.Articles],
        ['pagina', ListGroup.Pages],
        ['onbekend', null],
    ])('knows the kind %s', (kind, group) => {
        expect(askedSearch({ soort: kind, zoek: 'kip' }).group).toBe(group);
    });

    it.each(['0', '-3', '1.5', 'x', ''])('takes page 1 for "%s"', (page) => {
        expect(askedSearch({ pagina: page }).page).toBe(1);
    });

    it('takes the first of double parameters and cuts a long word', () => {
        const { word } = askedSearch({ zoek: ['a'.repeat(120), 'b'] });
        expect(word).toBe('a'.repeat(100));
    });

    it('is written back the same way', () => {
        expect(searchAddress({ word: '' })).toBe('/zoeken/');
        expect(searchAddress({ word: 'döner & kip' })).toBe(
            '/zoeken/?zoek=d%C3%B6ner+%26+kip',
        );
        expect(
            searchAddress({ group: ListGroup.Pages, page: 3, word: 'kip' }),
        ).toBe('/zoeken/?zoek=kip&soort=pagina&pagina=3');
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
