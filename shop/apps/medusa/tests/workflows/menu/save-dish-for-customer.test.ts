import { describe, expect, it } from 'vitest';

import { roomAt } from '../../../src/workflows/menu/save-dish-for-customer.ts';

const NOW = new Date('2027-01-09T12:00:00.000Z');

function rowsAt(...seconds: number[]) {
    return seconds.map((second, index) => ({
        created_at: new Date(NOW.getTime() - 60_000 + second * 1000),
        id: `saved-${index}`,
    }));
}

function orderAfter(
    rows: ReturnType<typeof rowsAt>,
    position: number | null,
): string[] {
    const { at, moved } = roomAt(rows, position, NOW);
    const changed = new Map(
        moved.map(({ created_at, id }) => [id, created_at]),
    );
    return [
        ...rows.map((row) => ({
            ...row,
            created_at: changed.get(row.id) ?? row.created_at,
        })),
        { created_at: at, id: 'new' },
    ]
        .toSorted(
            (one, other) =>
                one.created_at.getTime() - other.created_at.getTime() ||
                one.id.localeCompare(other.id),
        )
        .map(({ id }) => id);
}

describe('roomAt', () => {
    it.each([
        [null, ['saved-0', 'saved-1', 'saved-2', 'new']],
        [0, ['new', 'saved-0', 'saved-1', 'saved-2']],
        [2, ['saved-0', 'saved-1', 'new', 'saved-2']],
        [9, ['saved-0', 'saved-1', 'saved-2', 'new']],
    ])('puts a dish at place %s', (position, order) => {
        expect(orderAfter(rowsAt(1, 2, 3), position)).toEqual(order);
    });

    it('moves nothing when there is room', () => {
        expect(roomAt(rowsAt(1, 2, 3), 1, NOW).moved).toEqual([]);
    });

    it('makes room between dishes saved at the same moment', () => {
        expect(orderAfter(rowsAt(1, 1, 1), 2)).toEqual([
            'saved-0',
            'saved-1',
            'new',
            'saved-2',
        ]);
    });

    it('stays the last after a dish with a later moment', () => {
        expect(orderAfter(rowsAt(1, 90), null)).toEqual([
            'saved-0',
            'saved-1',
            'new',
        ]);
    });
});
