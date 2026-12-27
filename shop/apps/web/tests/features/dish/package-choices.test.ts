import { describe, expect, it } from 'vitest';

import { packageToOrder } from '~/features/dish/package-choices';

import {
    sampleChoice,
    sampleDish,
    sampleGroup,
    samplePackage,
} from '@minomarkt/web/tests/sample-dish';

const COLA = sampleDish('cola');
const PIZZA = sampleDish('pizza', {
    choiceGroups: [sampleGroup('size', [sampleChoice('large')])],
});
const WITH_COLA = samplePackage({
    items: [{ dishId: 'cola', id: 'item', pieces: 2, position: 0 }],
});

describe('what the button of a package gets', () => {
    it('is what it orders, without a choice group', () => {
        expect(packageToOrder(WITH_COLA, [COLA, PIZZA])).toEqual({
            address: 'samen',
            available: true,
            id: 'samen',
            itemIds: ['item'],
            needsChoices: false,
            priceCents: 3000,
        });
    });

    it('says that something must be chosen for one of its own dishes', () => {
        const withPizza = samplePackage({
            items: [{ dishId: 'pizza', id: 'item', pieces: 1, position: 0 }],
        });
        expect(packageToOrder(withPizza, [COLA, PIZZA]).needsChoices).toBe(
            true,
        );
    });
});
