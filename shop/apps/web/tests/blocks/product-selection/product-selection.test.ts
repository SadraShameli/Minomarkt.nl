import { DishCard } from '@minomarkt/shared/shapes/catalogue';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { describe, expect, it, vi } from 'vitest';

import { productSelection } from '~/blocks/product-selection/config';
import { shownDishes } from '~/blocks/product-selection/product-selection';

import { sampleDish } from '@minomarkt/web/tests/sample-dish';

vi.mock('~/server/shop', () => ({ readMenu: vi.fn(), readSettings: vi.fn() }));

const DISHES = [
    sampleDish('pizza'),
    sampleDish('cola'),
    sampleDish('hidden', { hiddenFromList: true }),
    sampleDish('off', { availability: DishAvailability.SoldOut }),
    sampleDish('saturday', { availability: DishAvailability.PreorderOpen }),
];

describe('the block with chosen dishes', () => {
    it('keeps the chosen order and shows a dish once', () => {
        expect(
            shownDishes(['cola', 'saturday', 'pizza', 'cola'], DISHES).map(
                ({ id }) => id,
            ),
        ).toEqual(['cola', 'saturday', 'pizza']);
    });

    it('leaves out what is gone, hidden or cannot be ordered', () => {
        expect(shownDishes(['gone', 'hidden', 'off'], DISHES)).toEqual([]);
    });

    it('sends the fields of a card and nothing else', () => {
        const [pizza] = shownDishes(['pizza'], DISHES);
        expect(pizza).toEqual(DishCard.parse(sampleDish('pizza')));
        expect(pizza).not.toHaveProperty('choiceGroups');
    });

    it('asks for 1 to 12 dishes', () => {
        expect(productSelection.fields).toContainEqual(
            expect.objectContaining({
                hasMany: true,
                maxRows: 12,
                minRows: 1,
                name: 'dishes',
                required: true,
            }),
        );
    });
});
