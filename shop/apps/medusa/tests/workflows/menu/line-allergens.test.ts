import { asValue } from '@medusajs/framework/awilix';
import {
    ContainerRegistrationKeys,
    createMedusaContainer,
} from '@medusajs/framework/utils';
import type { Term } from '@minomarkt/shared/shapes/choices';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { describe, expect, it, vi } from 'vitest';

import { DISH_MODULE } from '../../../src/modules/dish/index.ts';
import {
    allergensOfLine,
    type KnownAllergens,
    lineAllergens,
} from '../../../src/workflows/menu/line-allergens.ts';

function allergen(id: string, position: number): Term {
    return {
        address: id,
        drawing: null,
        id,
        kind: TermKind.Allergen,
        name: id,
        position,
        text: '',
    };
}

function chosen(choiceId: string | null) {
    return {
        choiceId,
        groupId: 'group_sauce',
        groupTitle: 'Saus',
        label: 'Verzonnen saus',
        priceCents: 0,
    };
}

const KNOWN: KnownAllergens = {
    allergens: [allergen('gluten', 1), allergen('melk', 2)],
    choices: new Map([
        ['choice_garlic', ['melk']],
        ['choice_plain', []],
    ]),
    dishes: new Map([
        ['dish_bread', { checked: true, termIds: ['gluten', 'tarwe'] }],
        ['dish_new', { checked: false, termIds: ['gluten'] }],
    ]),
};

function check(dishId: string | null, choiceIds: (string | null)[] = []) {
    const { allergens, checked } = allergensOfLine(
        { choices: choiceIds.map(chosen), dishId, id: 'line' },
        KNOWN,
    );
    return { allergens: allergens.map(({ id }) => id), checked };
}

describe('allergensOfLine', () => {
    it('joins the dish and its choices, in the order of the list', () => {
        expect(check('dish_bread', ['choice_garlic'])).toEqual({
            allergens: ['gluten', 'melk'],
            checked: true,
        });
    });

    it('names an allergen of dish and choice once', () => {
        const known: KnownAllergens = {
            ...KNOWN,
            choices: new Map([['choice_bun', ['gluten']]]),
        };
        const { allergens } = allergensOfLine(
            {
                choices: [chosen('choice_bun')],
                dishId: 'dish_bread',
                id: 'line',
            },
            known,
        );
        expect(allergens).toHaveLength(1);
    });

    it('leaves out ingredients', () => {
        expect(check('dish_bread').allergens).toEqual(['gluten']);
    });

    it('says when nobody checked the dish', () => {
        expect(check('dish_new')).toEqual({
            allergens: ['gluten'],
            checked: false,
        });
    });

    it.each([
        ['a dish that is gone', 'dish_gone', []],
        ['a dish without a number', null, []],
        ['a choice that is gone', 'dish_bread', ['choice_gone']],
        ['a choice without a number', 'dish_bread', [null]],
    ])('never calls %s checked', (_name, dishId, choiceIds) => {
        expect(check(dishId, choiceIds).checked).toBe(false);
    });
});

describe('lineAllergens', () => {
    it('reads all lines at once, each dish and choice one time', async () => {
        const graph = vi.fn(async ({ entity }: { entity: string }) => ({
            data:
                entity === 'product'
                    ? [
                          {
                              dish_details: {
                                  allergens_checked_at: '2027-01-02T10:00:00Z',
                              },
                              dish_terms: [{ id: 'gluten' }, null],
                              id: 'dish_bread',
                          },
                      ]
                    : [{ dish_terms: null, id: 'choice_plain' }],
        }));
        const scope = createMedusaContainer();
        scope.register(ContainerRegistrationKeys.QUERY, asValue({ graph }));
        scope.register(
            DISH_MODULE,
            asValue({
                listDishTerms: async () => [
                    {
                        address: 'gluten',
                        description: null,
                        drawing: null,
                        id: 'gluten',
                        kind: TermKind.Allergen,
                        name: 'Gluten',
                        position: 1,
                    },
                ],
            }),
        );
        const line = {
            choices: [chosen('choice_plain')],
            dishId: 'dish_bread',
        };
        const found = await lineAllergens(scope, [
            { ...line, id: 'line_alone' },
            { ...line, id: 'line_in_package' },
        ]);
        expect(graph).toHaveBeenCalledTimes(2);
        expect(graph.mock.calls.map(([asked]) => asked)).toContainEqual(
            expect.objectContaining({ filters: { id: ['dish_bread'] } }),
        );
        for (const id of ['line_alone', 'line_in_package']) {
            expect(found.get(id)).toMatchObject({
                allergens: [{ name: 'Gluten' }],
                checked: true,
            });
        }
    });
});
