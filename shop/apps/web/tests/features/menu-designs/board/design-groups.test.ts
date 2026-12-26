import { describe, expect, it } from 'vitest';

import {
    cardsPerRow,
    evenRows,
} from '~/features/menu-designs/board/screens';
import { DesignPurpose } from '~/features/menu-designs/designs/design';

const PHONE = 350;
const MIDDLE = 700;
const WIDE = 900;

function rowsOf(
    count: number,
    purpose: DesignPurpose,
    width: number,
): number[] {
    const cards = Array.from({ length: count }, (_, place) => place);

    return evenRows(cards, cardsPerRow({ count, purpose, width })).map(
        ({ length }) => length,
    );
}

describe('the rows of a group of designs', () => {
    it.each([
        [1, [1], [1]],
        [2, [2], [2]],
        [3, [2, 1], [2, 1]],
        [4, [2, 2], [2, 2]],
        [5, [2, 2, 1], [3, 2]],
        [6, [2, 2, 2], [3, 3]],
        [7, [2, 2, 2, 1], [3, 2, 2]],
    ])('fills them for %d TV designs', (count, middle, wide) => {
        expect(rowsOf(count, DesignPurpose.Tv, MIDDLE)).toEqual(middle);
        expect(rowsOf(count, DesignPurpose.Tv, WIDE)).toEqual(wide);
        expect(rowsOf(count, DesignPurpose.Tv, PHONE)).toHaveLength(count);
    });

    it.each([
        [1, [1]],
        [2, [2]],
        [3, [3]],
        [4, [2, 2]],
        [5, [3, 2]],
        [6, [3, 3]],
        [7, [3, 2, 2]],
    ])('fills them for %d designs on paper', (count, rows) => {
        for (const purpose of [DesignPurpose.Fold, DesignPurpose.Print]) {
            expect(rowsOf(count, purpose, MIDDLE)).toEqual(rows);
            expect(rowsOf(count, purpose, WIDE)).toEqual(rows);
            expect(rowsOf(count, purpose, PHONE)).toHaveLength(count);
        }
    });

    it('keeps the order of the designs', () => {
        expect(evenRows(['a', 'b', 'c', 'd', 'e'], 3)).toEqual([
            ['a', 'b', 'c'],
            ['d', 'e'],
        ]);
    });
});
