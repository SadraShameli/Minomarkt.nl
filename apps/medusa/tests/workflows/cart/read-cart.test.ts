import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    createMedusaContainer,
    Modules,
} from '@medusajs/framework/utils';
import { OrderingSettings } from '@minomarkt/shared/settings/ordering';
import { PointsSettings } from '@minomarkt/shared/settings/points';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CHOICES_MODULE } from '~/modules/choices/index';
import { applyAmounts } from '~/workflows/cart/apply-amounts';
import { readCart, readSavedCart } from '~/workflows/cart/read-cart';

vi.mock('~/modules/system/settings/read', () => ({
    readSettings: async (group: string) =>
        group === SettingGroup.Points
            ? PointsSettings.parse({})
            : OrderingSettings.parse({}),
}));

interface Question {
    readonly entity: string;
    readonly fields: readonly string[];
    readonly filters: { readonly id: unknown };
}

const SAUCE = {
    choiceId: 'choice_sauce',
    groupId: 'group_1',
    groupTitle: 'Saus',
    label: 'Knoflook',
    priceCents: 50,
};

const EUROS: Record<string, number> = { variant_sauce: 0.75, variant_soup: 6 };

const graph = vi.fn<(question: Question) => Promise<{ data: object[] }>>();
const setLineItemAdjustments = vi.fn();
let scope: MedusaContainer;

function itemWith(adjustments: readonly object[]) {
    return {
        adjustments,
        id: 'line_soup',
        is_custom_price: true,
        is_tax_inclusive: true,
        metadata: { choices: [SAUCE], package: null, position: 0 },
        product_id: 'soup',
        quantity: 2,
        requires_shipping: true,
        tax_lines: [{ rate: 9 }],
        title: 'Soep',
        unit_price: 6.75,
        variant_id: 'variant_soup',
    };
}

function answerWith(adjustments: readonly object[] = []): void {
    graph.mockImplementation(async ({ entity, filters }: Question) => {
        switch (entity) {
            case 'cart': {
                return {
                    data: [
                        {
                            currency_code: 'eur',
                            email: null,
                            id: 'cart_1',
                            items: [itemWith(adjustments)],
                            metadata: null,
                            region_id: 'reg_nl',
                        },
                    ],
                };
            }
            case 'product_variant': {
                return {
                    data: [filters.id].flat().map((id) => ({
                        calculated_price: {
                            calculated_amount: EUROS[String(id)] ?? null,
                            calculated_price: { price_list_type: null },
                            original_amount: EUROS[String(id)] ?? null,
                        },
                        id,
                    })),
                };
            }
            default: {
                return { data: [{ id: 'soup' }] };
            }
        }
    });
}

function questionsFor(entity: string): Question[] {
    return graph.mock.calls
        .map(([question]) => question)
        .filter((question) => question.entity === entity);
}

beforeEach(() => {
    graph.mockReset();
    setLineItemAdjustments.mockReset().mockResolvedValue([]);
    answerWith();
    scope = createMedusaContainer();
    scope.register({
        [CHOICES_MODULE]: asValue({
            listChoices: async () => [
                { id: SAUCE.choiceId, variant_id: 'variant_sauce' },
            ],
            listDishChoices: async () => [],
        }),
        [ContainerRegistrationKeys.QUERY]: asValue({ graph }),
        [Modules.CART]: asValue({ setLineItemAdjustments }),
    });
});

describe('a cart', () => {
    it('asks the prices of dishes and choices in one question', async () => {
        const { lines } = await readCart(scope, 'cart_1');
        expect(lines).toMatchObject([
            { choices: [{ priceCents: 75 }], dishCents: 600, vatRate: 900 },
        ]);
        expect(
            questionsFor('product_variant').map(({ filters }) => filters.id),
        ).toEqual([['variant_soup', 'variant_sauce']]);
    });

    it('is read as it was saved without asking a price', async () => {
        const { lines } = await readSavedCart(scope, 'cart_1');
        expect(lines).toEqual([
            {
                choices: [SAUCE],
                dishId: 'soup',
                id: 'line_soup',
                name: 'Soep',
                package: null,
                pieces: 2,
                position: 0,
            },
        ]);
        expect(graph).toHaveBeenCalledOnce();
    });
});

describe('the discounts of a cart', () => {
    beforeEach(() => {
        EUROS.variant_sauce = 0.5;
        EUROS.variant_soup = 6.25;
    });

    it('are not written when there were none and there are none', async () => {
        const { addedAdjustments, removedAdjustments } = await applyAmounts(
            scope,
            'cart_1',
        );
        expect(setLineItemAdjustments).not.toHaveBeenCalled();
        expect([addedAdjustments, removedAdjustments]).toEqual([[], []]);
    });

    it('go away when only old ones are left', async () => {
        answerWith([
            { amount: 1, code: null, description: 'Punten', id: 'adj_points' },
        ]);
        const { removedAdjustments } = await applyAmounts(scope, 'cart_1');
        expect(setLineItemAdjustments).toHaveBeenCalledExactlyOnceWith(
            'cart_1',
            [],
        );
        expect(removedAdjustments).toEqual(['adj_points']);
    });
});
