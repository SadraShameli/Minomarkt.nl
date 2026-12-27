import { describe, expect, it } from 'vitest';

import {
    cartLineItem,
    cartPackageItem,
    dishItem,
} from '~/features/measuring/items';

const names = { googleId: '1434', googleName: 'Kaas', name: 'Cheese' };

describe('the name that Google gets', () => {
    it('is Dutch in every language', () => {
        const price = { offer: null, priceCents: 1000, requiredCents: 0 };
        expect(dishItem({ ...names, ...price }).name).toBe('Kaas');
        expect(
            cartLineItem({ ...names, pieceCents: 1000, pieces: 1 }).name,
        ).toBe('Kaas');
        expect(
            cartPackageItem({ ...names, pieces: 1, totalCents: 1000 }).name,
        ).toBe('Kaas');
    });

    it('is the name itself on a Dutch page', () => {
        const { name, priceCents } = dishItem({
            googleId: '1434',
            name: 'Kaas',
            offer: null,
            priceCents: 1000,
            requiredCents: 100,
        });
        expect(name).toBe('Kaas');
        expect(priceCents).toBe(1100);
    });
});
