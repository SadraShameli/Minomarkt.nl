import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { describe, expect, it } from 'vitest';

import { CHOICES_MODULE } from '~/modules/choices/index';
import { DISH_MODULE } from '~/modules/dish/index';
import { touchedByTranslation } from '~/workflows/catalogue/translated-dishes';

function scopeWith(translation?: object): MedusaContainer {
    const parts: Readonly<Record<string, object>> = {
        [CHOICES_MODULE]: {
            listChoices: async () => [{ group_id: 'size' }],
            listDishChoiceGroups: async () => [{ product_id: 'with_group' }],
        },
        [DISH_MODULE]: {
            listDishDetails: async () => [{ product_id: 'with_details' }],
        },
        [Modules.PRODUCT]: {
            listProducts: async () => [{ id: 'one' }, { id: 'two' }],
        },
        [Modules.TRANSLATION]: {
            listTranslations: async () => (translation ? [translation] : []),
        },
    };
    return {
        resolve: (name: string) => parts[name],
    } as unknown as MedusaContainer;
}

describe('a saved translation', () => {
    it.each([
        ['product', ['id']],
        ['choice', ['with_group']],
        ['choice_group', ['with_group']],
        ['dish_details', ['with_details']],
        ['region', []],
    ])('of a %s touches its dishes', async (reference, productIds) => {
        const scope = scopeWith({ reference, reference_id: 'id' });
        expect(await touchedByTranslation(scope, 'trans_1')).toEqual({
            categoryIds: [],
            productIds,
        });
    });

    it('that is gone touches every dish', async () => {
        expect(await touchedByTranslation(scopeWith(), 'trans_1')).toEqual({
            categoryIds: [],
            productIds: ['one', 'two'],
        });
    });
});
