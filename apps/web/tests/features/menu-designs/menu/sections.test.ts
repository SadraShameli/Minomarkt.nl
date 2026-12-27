import { describe, expect, it } from 'vitest';

import {
    rowsOfList,
    sectionsOf,
} from '~/features/menu-designs/menu/sections';

import { sampleItem } from './sample-item';
import { sampleMenu } from './sample-menu';

describe('the sections of a menu', () => {
    it('follow the asked order and leave out what is empty', () => {
        const menu = sampleMenu({
            Pizza: [sampleItem('margherita')],
            Wraps: [],
            Pide: [sampleItem('kaas'), sampleItem('spinazie')],
        });
        expect(
            sectionsOf(menu, ['Pide', 'Wraps', 'Pizza']).map(
                ({ category, items }) => [
                    category.name,
                    items.map(({ id }) => id),
                ],
            ),
        ).toEqual([
            ['Pide', ['kaas', 'spinazie']],
            ['Pizza', ['margherita']],
        ]);
    });
});

describe('the rows of a list', () => {
    it.each([
        [{ lettersPerLine: 68, textLine: 0.8, title: 1.6 }, 5.2],
        [{ lettersPerLine: 72, textLine: 0.85, title: 1.6 }, 4.45],
        [{ lettersPerLine: 72, textLine: 0.85, title: 1.3 }, 4.15],
    ])('keep the numbers of the design: %o', (sizes, rows) => {
        const items = [
            sampleItem('a'),
            sampleItem('b', { description: 'x'.repeat(70) }),
        ];
        expect(rowsOfList(items, sizes)).toBeCloseTo(rows);
    });

    it('are only the title without a dish', () => {
        expect(
            rowsOfList([], { lettersPerLine: 72, textLine: 0.85, title: 1.6 }),
        ).toBe(1.6);
    });
});
