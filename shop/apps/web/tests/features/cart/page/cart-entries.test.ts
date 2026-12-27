import { describe, expect, it } from 'vitest';

import {
    cartEntries,
    neighbourOf,
    restoredEntry,
} from '~/features/cart/page/cart-entries';

import { EXAMPLE_CART } from '@minomarkt/web/tests/features/checkout/example-cart';
import { sampleLine, samplePackage } from '../sample-cart';

const A = sampleLine('a', { name: 'Wrap', position: 0 });
const B = samplePackage('b', ['x'], { position: 1 });
const C = sampleLine('c', { name: 'Kapsalon', position: 2 });
const ALL = { lines: [C, A], packages: [B] };

describe('the lines of the cart', () => {
    it('stand in the order in which they were added', () => {
        expect(cartEntries(ALL).map(({ id }) => id)).toEqual(['a', 'b', 'c']);
    });

    it.each([
        ['a', { lines: [C], packages: [B] }, 'b'],
        ['b', { lines: [A, C], packages: [] }, 'c'],
        ['c', { lines: [A], packages: [B] }, 'b'],
        ['c', { lines: [], packages: [] }, null],
    ])('after removing %s the next one is found', (id, after, next) => {
        expect(neighbourOf(id, ALL, after)).toBe(next);
    });

    it('finds the line that came back at its place', () => {
        const other = sampleLine('other', { name: 'Kapsalon', position: 0 });
        const before = {
            removed: [{ key: 'old', name: 'Kapsalon', position: 2 }],
        };
        const after = { ...EXAMPLE_CART, lines: [other, C] };
        expect(restoredEntry('old', before, after)).toBe('c');
        expect(
            restoredEntry('old', before, { ...after, lines: [other] }),
        ).toBe('other');
        expect(restoredEntry('unknown', before, after)).toBeNull();
    });
});
