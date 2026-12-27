import { describe, expect, it, vi } from 'vitest';

import {
    cutOfList,
    groupSuggestions,
    namePartsOf,
    suggestionsFrom,
} from '~/features/search/suggestion-groups';

vi.mock('~/features/search/fallback-action', () => ({ askFallback: vi.fn() }));

function hit(objectID: string, group: string, title = objectID) {
    return { group, objectID, title, url: `/${objectID}/` };
}

const HITS = [
    hit('wrap', 'products', 'Catering wrap'),
    hit('feast', 'bundles'),
    hit('bowl', 'products'),
    hit('catering', 'pages', 'Catering'),
];

describe('the groups of suggestions', () => {
    it('keep the order of the answer', () => {
        const groups = groupSuggestions(suggestionsFrom(HITS), 'cater');
        expect(
            groups.map(({ group, items }) => [
                group,
                items.map(({ id }) => id),
            ]),
        ).toEqual([
            ['products', ['wrap', 'bowl']],
            ['bundles', ['feast']],
            ['pages', ['catering']],
        ]);
    });

    it('start with the group that has exactly the typed name', () => {
        const groups = groupSuggestions(suggestionsFrom(HITS), ' catering ');
        expect(groups.map(({ group }) => group)).toEqual([
            'pages',
            'products',
            'bundles',
        ]);
    });

    it('know the place of each result, and leave out a broken one', () => {
        const suggestions = suggestionsFrom([HITS[0], { title: 'x' }, HITS[1]]);
        expect(suggestions.map(({ id, place }) => [id, place])).toEqual([
            ['wrap', 1],
            ['feast', 3],
        ]);
    });
});

describe('the parts of a name', () => {
    it('are the found letters and what stands around them', () => {
        expect(
            namePartsOf('Kip__ais-highlight__shoarma__/ais-highlight__ groot'),
        ).toEqual([
            { isMarked: false, text: 'Kip' },
            { isMarked: true, text: 'shoarma' },
            { isMarked: false, text: ' groot' },
        ]);
    });

    it('stay text when they hold code', () => {
        expect(namePartsOf('<b>Kip</b>')).toEqual([
            { isMarked: false, text: '<b>Kip</b>' },
        ]);
    });
});

describe('the end of the list', () => {
    const rows = [0, 60, 120].map((top) => ({
        bottom: top + 60,
        roomBelowText: 8,
        top,
    }));

    it.each([
        ['a whole row', 120, 0],
        ['a sliver of the next row', 130, 10],
        ['more than half of the next row', 160, 10],
        ['a row without the room below its text', 175, 0],
        ['the first row alone', 40, 0],
    ])('is right after %s', (_name, end, cut) => {
        expect(cutOfList(rows, [], end)).toBe(cut);
    });

    it('never is a title without rows', () => {
        const [first, second] = rows;
        const shown = [first, second].filter((row) => row !== undefined);
        const title = { bottom: 150, top: 125 };
        expect(cutOfList(shown, [title], 160)).toBe(35);
    });
});
