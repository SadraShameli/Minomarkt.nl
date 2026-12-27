import { lowestPrice, requiredChoicesCents } from '@minomarkt/money';
import type { ChoiceGroup } from '@minomarkt/shared/shapes/choices';
import { ChoiceKind } from '@minomarkt/shared/values/catalogue';
import { describe, expect, it } from 'vitest';

function group(
    id: string,
    prices: readonly (readonly [string, number, boolean])[],
    changes: Partial<ChoiceGroup> = {},
): ChoiceGroup {
    return {
        choices: prices.map(([choiceId, priceCents, available], position) => ({
            allergens: [],
            available,
            id: choiceId,
            ingredientId: null,
            label: choiceId,
            position,
            priceCents,
            startAnswer: false,
            stock: null,
            text: '',
        })),
        helpText: '',
        id,
        isSize: false,
        kind: ChoiceKind.Single,
        maximum: 1,
        minimum: 1,
        position: 0,
        required: true,
        shownWhen: null,
        title: id,
        ...changes,
    };
}

describe('the lowest price of a dish', () => {
    it.each<readonly [string, readonly ChoiceGroup[], number]>([
        ['without choices', [], 950],
        [
            'with a required choice that always costs',
            [
                group('sauce', [
                    ['garlic', 100, true],
                    ['sambal', 100, true],
                ]),
            ],
            1050,
        ],
        [
            'with the cheapest size that is there',
            [
                group('size', [
                    ['small', 100, false],
                    ['large', 300, true],
                    ['family', 600, true],
                ]),
            ],
            1250,
        ],
        [
            'without what is optional',
            [group('sauce', [['garlic', 50, true]], { required: false })],
            950,
        ],
        [
            'with two required answers',
            [
                group(
                    'sides',
                    [
                        ['a', 200, true],
                        ['b', 100, true],
                        ['c', 150, true],
                    ],
                    { kind: ChoiceKind.Multiple, maximum: 2, minimum: 2 },
                ),
            ],
            1200,
        ],
        [
            'around a group that only follows a cheap answer',
            [
                group('style', [
                    ['menu', 100, true],
                    ['single', 200, true],
                ]),
                group('drink', [['cola', 250, true]], {
                    shownWhen: { choiceIds: ['menu'], groupId: 'style' },
                }),
            ],
            1150,
        ],
    ])('is right %s', (_name, groups, cents) => {
        const requiredCents = requiredChoicesCents(groups);
        expect(
            lowestPrice({ offer: null, priceCents: 950, requiredCents }),
        ).toBe(cents);
    });

    it('starts from the offer of today', () => {
        const offer = { endsAt: null, priceCents: 800, wasCents: 950 };
        expect(
            lowestPrice({ offer, priceCents: 950, requiredCents: 100 }),
        ).toBe(900);
    });

    it('does not exist without a price', () => {
        expect(
            lowestPrice({ offer: null, priceCents: null, requiredCents: 100 }),
        ).toBeNull();
    });
});
