import type { ShopProblem } from '@minomarkt/shared/problems';
import { describe, expect, it } from 'vitest';

import { closedText, refusalText } from '~/features/cart/refusal-text';

import { sampleLine, samplePackage, samplePackageLine } from './sample-cart';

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
        expect(refusalText(problem)).toBe(text);
    });
});

describe('the checkout', () => {
    it('is open for a cart without problems', () => {
        expect(
            closedText({
                lines: [sampleLine('one')],
                packages: [],
                problems: [],
            }),
        ).toBeNull();
    });

    it('stays open for a dish with an allergen to avoid', () => {
        expect(
            closedText({
                lines: [sampleLine('one', { problems: [ALLERGEN] })],
                packages: [],
                problems: [],
            }),
        ).toBeNull();
    });

    it('is closed by a dish inside a package', () => {
        const copy = samplePackage('copy', []);
        expect(
            closedText({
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
            }),
        ).toBe('Kapsalon is niet beschikbaar.');
    });

    it('names the limit first', () => {
        expect(
            closedText({
                lines: [sampleLine('one', { problems: [OFF] })],
                packages: [],
                problems: [{ code: 'too_heavy', values: { maximumKg: 50 } }],
            }),
        ).toBe('Maximaal 50 kg per bestelling.');
    });
});
