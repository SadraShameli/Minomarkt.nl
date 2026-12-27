import {
    makeChoice,
    makeDish,
    makeGroup,
} from '@minomarkt/medusa/tests/workflows/menu/examples';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import type { ChoiceGroup } from '@minomarkt/shared/shapes/choices';
import { ChoiceKind } from '@minomarkt/shared/values/catalogue';
import { describe, expect, it } from 'vitest';

import { readMenuFault } from '~/workflows/google/menu-fault';
import { menuPricesOf, moneyOf } from '~/workflows/google/menu-price';

function groupWith(
    id: string,
    prices: Readonly<Record<string, number>>,
    values: Partial<ChoiceGroup> = {},
): ChoiceGroup {
    return makeGroup(id, {
        choices: Object.entries(prices).map(([label, priceCents]) =>
            makeChoice(label, { priceCents }),
        ),
        required: true,
        ...values,
    });
}

function faultOf(values: Partial<Dish>) {
    try {
        menuPricesOf(makeDish('pizza', values));
        return null;
    } catch (error) {
        return readMenuFault(error);
    }
}

describe('the price of a dish on the Google menu', () => {
    it('is one dish with two options for three sizes and crusts', () => {
        const dish = makeDish('pizza', {
            choiceGroups: [
                groupWith('crust', { thick: 100, thin: 0, filled: 150 }),
                groupWith('size', { large: 500, small: 0, medium: 300 }),
            ],
        });
        expect(menuPricesOf(dish)).toEqual([
            { choice: 'small', priceCents: 1000 },
            { choice: 'medium', priceCents: 1300 },
            { choice: 'large', priceCents: 1500 },
        ]);
    });

    it('counts the cheapest answer of every other required group', () => {
        const dish = makeDish('pizza', {
            choiceGroups: [
                groupWith('sauce', { garlic: 50, sambal: 75 }),
                groupWith('size', { small: 0, large: 500 }),
            ],
        });
        expect(menuPricesOf(dish)[0].priceCents).toBe(1050);
    });

    it.each([
        ['no groups', []],
        ['equal prices', [groupWith('sauce', { garlic: 0, sambal: 0 })]],
        [
            'only a choice that is not required',
            [groupWith('extra', { a: 0, b: 90 }, { required: false })],
        ],
    ])('has no options with %s', (_name, choiceGroups) => {
        expect(menuPricesOf(makeDish('pizza', { choiceGroups }))).toEqual([
            { choice: null, priceCents: 1000 },
        ]);
    });

    it('passes over an answer that is switched off', () => {
        const size = groupWith('size', { small: 0, large: 500 });
        const choices = size.choices.map((choice) => ({
            ...choice,
            available: choice.id !== 'small',
        }));
        const dish = makeDish('pizza', {
            choiceGroups: [{ ...size, choices }],
        });
        expect(menuPricesOf(dish)).toEqual([
            { choice: null, priceCents: 1500 },
        ]);
    });

    it('is the offer of today', () => {
        const offer = { endsAt: null, priceCents: 800, wasCents: null };
        expect(menuPricesOf(makeDish('pizza', { offer }))[0].priceCents).toBe(
            800,
        );
    });

    it.each<[string, Partial<Dish>]>([
        ['no price', { priceCents: null }],
        [
            'a condition',
            {
                choiceGroups: [
                    groupWith(
                        'size',
                        { small: 0 },
                        { shownWhen: { choiceIds: ['a'], groupId: 'b' } },
                    ),
                ],
            },
        ],
        [
            'several answers',
            {
                choiceGroups: [
                    groupWith(
                        'sauces',
                        { garlic: 0 },
                        { kind: ChoiceKind.Multiple },
                    ),
                ],
            },
        ],
        ['no answer left', { choiceGroups: [groupWith('size', {})] }],
    ])('does not exist with %s, and names the dish', (_name, values) => {
        expect(faultOf(values)).toMatchObject({
            dish: { id: 'pizza', name: 'pizza' },
            fault: 'no_fixed_price',
        });
    });
});

describe('money for Google', () => {
    it.each([
        [1295, '12', 950_000_000],
        [5, '0', 50_000_000],
        [1000, '10', 0],
    ])('writes %i cents in units and nanos', (cents, units, nanos) => {
        expect(moneyOf(cents)).toEqual({ currencyCode: 'EUR', nanos, units });
    });
});
