import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { Locale, LOCALES } from '@minomarkt/shared/values/locale';
import { shopWordsIn } from '@minomarkt/web/tests/shop-words-in';
import { describe, expect, it } from 'vitest';

import { addedText, closedText, refusalText } from '~/features/cart/cart-texts';

import { sampleLine, samplePackage, samplePackageLine } from './sample-cart';

const DUTCH = shopWordsIn(Locale.Dutch);

const dish = { id: 'kapsalon', name: 'Kapsalon' };
const OFF: ShopProblem = { code: 'dish_off', values: { dish } };
const ALLERGEN: ShopProblem = {
    code: 'has_your_allergen',
    values: {
        allergens: [{ id: 'gluten', name: 'Gluten' }],
        choice: null,
        dish,
    },
};

describe('the text of a refusal', () => {
    it.each<[ShopProblem, string]>([
        [OFF, 'Kapsalon is niet beschikbaar.'],
        [
            { code: 'busy', values: {} },
            'Er ging iets mis. Probeer het opnieuw.',
        ],
        [
            { code: 'not_found', values: {} },
            'Er ging iets mis. Probeer het opnieuw.',
        ],
        [
            {
                code: 'preorder_too_late',
                values: { deadline: '2027-01-08T11:00:00.000Z', dish },
            },
            'Voorbestellen van Kapsalon is gesloten.',
        ],
    ])('explains %o', (problem, text) => {
        expect(refusalText(problem, DUTCH)).toBe(text);
    });
});

describe('the checkout', () => {
    it('is open for a cart without problems', () => {
        expect(
            closedText(
                {
                    lines: [sampleLine('one')],
                    packages: [],
                    problems: [],
                },
                DUTCH,
            ),
        ).toBeNull();
    });

    it('stays open for a dish with an allergen to avoid', () => {
        expect(
            closedText(
                {
                    lines: [sampleLine('one', { problems: [ALLERGEN] })],
                    packages: [],
                    problems: [],
                },
                DUTCH,
            ),
        ).toBeNull();
    });

    it('is closed by a dish inside a package', () => {
        const copy = samplePackage('copy', []);
        expect(
            closedText(
                {
                    lines: [],
                    packages: [
                        {
                            ...copy,
                            lines: [
                                samplePackageLine('one', { problems: [OFF] }),
                            ],
                        },
                    ],
                    problems: [],
                },
                DUTCH,
            ),
        ).toBe('Kapsalon is niet beschikbaar.');
    });

    it('names the limit first', () => {
        expect(
            closedText(
                {
                    lines: [sampleLine('one', { problems: [OFF] })],
                    packages: [],
                    problems: [
                        { code: 'too_heavy', values: { maximumKg: 50 } },
                    ],
                },
                DUTCH,
            ),
        ).toBe('Maximaal 50 kg per bestelling.');
    });
});

it.each(LOCALES)('names the dish that was added in %s', (locale) => {
    const { common } = shopWordsIn(locale);
    expect(addedText('Kapsalon', 1, common)).toContain('Kapsalon');
    expect(addedText('Kapsalon', 3, common)).toContain(
        locale === Locale.Persian ? '3 عدد Kapsalon' : '3× Kapsalon',
    );
});
