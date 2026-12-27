import { describe, expect, it } from 'vitest';

import {
    MOST_TILES,
    tilesFor,
    TileShape,
} from '~/features/menu/packages/tile-plan';

const COUNTS = Array.from({ length: MOST_TILES }, (_, index) => index + 1);

const COMPUTER: Readonly<Record<TileShape, readonly [number, number]>> = {
    [TileShape.Big]: [2, 2],
    [TileShape.Full]: [4, 2],
    [TileShape.Slim]: [1, 2],
    [TileShape.Wide]: [2, 1],
};

const PHONE: Readonly<Record<TileShape, readonly [number, number]>> = {
    [TileShape.Big]: [2, 1],
    [TileShape.Full]: [2, 1],
    [TileShape.Slim]: [1, 1],
    [TileShape.Wide]: [1, 1],
};

function holesIn(
    count: number,
    columns: number,
    sizes: typeof COMPUTER,
): number {
    const taken = new Set<string>();
    let row = 0;
    let column = 0;
    let rows = 0;
    for (const { shape } of tilesFor(count)) {
        const [width, height] = sizes[shape];
        const cells = () =>
            Array.from({ length: width * height }, (_, index) =>
                [
                    row + Math.floor(index / width),
                    column + (index % width),
                ].join(':'),
            );
        while (
            column + width > columns ||
            cells().some((cell) => taken.has(cell))
        ) {
            column += 1;
            if (column >= columns) {
                column = 0;
                row += 1;
            }
        }
        cells().forEach((cell) => taken.add(cell));
        rows = Math.max(rows, row + height);
        column += width;
    }
    return rows * columns - taken.size;
}

describe('the plan of the tiles', () => {
    it.each(COUNTS)('gives each of %i packages a place', (count) => {
        expect(tilesFor(count)).toHaveLength(count);
    });

    it.each(COUNTS)('leaves no hole with %i packages', (count) => {
        expect(holesIn(count, 4, COMPUTER)).toBe(0);
        expect(holesIn(count, 2, PHONE)).toBe(0);
    });

    it('gives nothing without packages', () => {
        expect(tilesFor(0)).toEqual([]);
    });
});
