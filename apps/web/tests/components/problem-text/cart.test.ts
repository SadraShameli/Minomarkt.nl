import { ProblemCode } from '@minomarkt/shared/problems';
import { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { Locale, LOCALES } from '@minomarkt/shared/values/locale';
import { shopWordsIn } from '@minomarkt/web/tests/shop-words-in';
import { describe, expect, it } from 'vitest';

import {
    cartProblemText,
    removedCouponText,
    removedWelcomeText,
} from '~/components/problem-text/cart';
import { checkoutProblemTexts } from '~/components/problem-text/checkout';

const DUTCH = shopWordsIn(Locale.Dutch);

const dish = { id: 'prod_1', name: 'Kapsalon' };
const group = { id: 'group_1', name: 'Saus' };
const choice = { id: 'choice_1', name: 'Knoflooksaus' };
const code = 'Zomer10';
const NO_POINTS =
    'Je Mino Punten kunnen op dit moment niet worden ingewisseld.';

const TEXTS: readonly [ShopProblem, string][] = [
    [{ code: 'dish_off', values: { dish } }, 'Kapsalon is niet beschikbaar.'],
    [
        { code: 'choice_off', values: { choice, dish, group } },
        'Je keuze bij Saus is niet meer beschikbaar. Kies iets anders.',
    ],
    [
        { code: 'choice_required', values: { dish, group } },
        'Maak nog een keuze bij Saus.',
    ],
    [
        { code: 'choice_too_few', values: { dish, group, minimum: 2 } },
        'Maak minstens 2 keuzes bij Saus.',
    ],
    [
        { code: 'choice_too_many', values: { dish, group, maximum: 1 } },
        'Je kunt hooguit 1 keuze maken bij Saus.',
    ],
    [
        { code: 'not_enough_stock', values: { item: dish, left: 3 } },
        'Er is nog maar 3× Kapsalon op voorraad.',
    ],
    [
        {
            code: 'has_your_allergen',
            values: {
                allergens: [
                    { id: 'term_1', name: 'Gluten' },
                    { id: 'term_2', name: 'Melk' },
                ],
                choice: null,
                dish,
            },
        },
        'Kapsalon bevat allergenen die je wilt vermijden: Gluten, Melk.',
    ],
    [
        {
            code: 'package_incomplete',
            values: { package: { id: 'pack_1', name: 'Borrelpakket' } },
        },
        'Borrelpakket is niet beschikbaar.',
    ],
    [
        { code: 'dish_gone', values: { dish } },
        'Kapsalon is niet meer beschikbaar.',
    ],
    [
        { code: 'line_gone', values: {} },
        'Dit gerecht zit niet meer in je winkelmandje.',
    ],
    [
        { code: 'package_gone', values: {} },
        'Dit pakket is niet meer beschikbaar.',
    ],
    [
        { code: 'too_many_items', values: { maximum: 100 } },
        'Maximaal 100 producten per bestelling. Elk gerecht in een pakket telt mee.',
    ],
    [
        { code: 'too_many_of_dish', values: { dish, maximum: 20 } },
        'Maximaal 20× Kapsalon per bestelling.',
    ],
    [
        { code: 'too_heavy', values: { maximumKg: 50 } },
        'Maximaal 50 kg per bestelling.',
    ],
    [
        {
            code: 'too_many_attempts',
            values: { limit: 'Cart change', waitSeconds: 60 },
        },
        'Te veel aanvragen. Probeer het later opnieuw.',
    ],
    [
        { code: 'coupon_unknown', values: { code } },
        'Kortingscode "Zomer10" bestaat niet.',
    ],
    [
        { code: 'coupon_expired', values: { code, moment: 'after' } },
        'Kortingscode "Zomer10" is verlopen.',
    ],
    [
        { code: 'coupon_minimum', values: { amountCents: 1500, code } },
        'Kortingscode "Zomer10" geldt vanaf €15,00.',
    ],
    [
        { code: 'coupon_maximum', values: { amountCents: 5000, code } },
        'Kortingscode "Zomer10" geldt tot en met €50,00.',
    ],
    [
        { code: 'coupon_used', values: { code } },
        'Kortingscode "Zomer10" is al zo vaak gebruikt als mag.',
    ],
    [
        { code: 'coupon_stands_alone', values: { code } },
        'Kortingscode "Zomer10" is al toegepast en werkt niet samen met een andere kortingscode.',
    ],
    [
        { code: 'coupon_not_for_these', values: { code } },
        'Kortingscode "Zomer10" geldt niet voor de producten in je winkelmandje.',
    ],
    [
        { code: 'coupon_not_for_all', values: { code } },
        'Kortingscode "Zomer10" geldt niet voor alle producten in je winkelmandje.',
    ],
    [
        { code: 'coupon_not_on_offer', values: { code } },
        'Kortingscode "Zomer10" geldt niet voor producten in de aanbieding.',
    ],
    [
        { code: 'coupon_email', values: { address: 'missing', code } },
        'Vul bij het afrekenen een geldig e-mailadres in om kortingscode "Zomer10" te gebruiken.',
    ],
    [
        { code: 'coupon_already_added', values: { code } },
        'Kortingscode "Zomer10" is al toegepast.',
    ],
    [{ code: 'points_too_few', values: { balance: 10 } }, NO_POINTS],
    [{ code: 'points_minimum', values: { minimum: 50 } }, NO_POINTS],
    [{ code: 'points_maximum', values: { maximum: 200 } }, NO_POINTS],
];

const OWN_GROUPS =
    /^(?:choice_(?:off|required|too)|coupon_|dish_|has_your_|line_|not_enough_|package_|points_|too_)/;

function isOwn(problemCode: ProblemCode): boolean {
    return OWN_GROUPS.test(problemCode);
}

describe('the texts of the cart', () => {
    it.each(LOCALES)('are sentences in %s, never a code', (locale) => {
        const words = shopWordsIn(locale);
        for (const [problem] of TEXTS) {
            const text = cartProblemText(problem, words);
            expect(text).toMatch(/\p{L}.*[.!?]$/u);
            expect(text).not.toMatch(/[{}<>_]|problems\./);
        }
    });

    it('keeps amounts from left to right in Arabic and Persian', () => {
        const problem = {
            code: 'coupon_minimum',
            values: { amountCents: 1500, code },
        } as const;
        for (const locale of [Locale.Arabic, Locale.Persian]) {
            expect(cartProblemText(problem, shopWordsIn(locale))).toMatch(
                /\u2066[^\u2069]*15[^\u2069]*\u2069/,
            );
        }
    });

    it('counts in every form of Polish', () => {
        const words = shopWordsIn(Locale.Polish);
        const textOf = (minimum: number) =>
            cartProblemText(
                { code: 'choice_too_few', values: { dish, group, minimum } },
                words,
            );
        expect(textOf(1)).toContain('1 opcję');
        expect(textOf(2)).toContain('2 opcje');
        expect(textOf(5)).toContain('5 opcji');
    });

    it.each(TEXTS)('says what $code means', (problem, expected) => {
        expect(ShopProblem.parse(problem)).toEqual(problem);
        expect(cartProblemText(problem, DUTCH)).toBe(expected);
    });

    it('has a text for every code of dishes, limits, coupons and points', () => {
        expect(TEXTS.map(([problem]) => problem.code).toSorted()).toEqual(
            Object.values(ProblemCode).filter(isOwn).toSorted(),
        );
    });

    it('shares no code with the checkout', () => {
        for (const [problem] of TEXTS) {
            expect(checkoutProblemTexts(problem, DUTCH)).toBeNull();
        }
    });

    it('leaves the codes of another part to that part', () => {
        expect(
            cartProblemText({ code: 'time_missing', values: {} }, DUTCH),
        ).toBeNull();
    });

    it('names the choice that holds an allergen', () => {
        expect(
            cartProblemText(
                {
                    code: 'has_your_allergen',
                    values: {
                        allergens: [{ id: 'term_2', name: 'Melk' }],
                        choice,
                        dish,
                    },
                },
                DUTCH,
            ),
        ).toBe('Knoflooksaus bevat allergenen die je wilt vermijden: Melk.');
    });

    it('says that nothing is left', () => {
        expect(
            cartProblemText(
                {
                    code: 'not_enough_stock',
                    values: { item: dish, left: 0 },
                },
                DUTCH,
            ),
        ).toBe('Kapsalon is niet op voorraad.');
    });

    it('says that a coupon has not started yet', () => {
        expect(
            cartProblemText(
                {
                    code: 'coupon_expired',
                    values: { code, moment: 'before' },
                },
                DUTCH,
            ),
        ).toBe('Kortingscode "Zomer10" is niet geldig.');
    });
});

describe('a coupon that fell away', () => {
    it('names the minimum', () => {
        expect(
            removedCouponText(
                code,
                {
                    code: 'coupon_minimum',
                    values: { amountCents: 1500, code },
                },
                DUTCH,
            ),
        ).toBe(
            'Kortingscode "Zomer10" geldt vanaf €15,00 en is uit je bestelling gehaald.',
        );
    });

    it('gives the reason', () => {
        expect(
            removedCouponText(
                code,
                {
                    code: 'coupon_expired',
                    values: { code, moment: 'after' },
                },
                DUTCH,
            ),
        ).toBe(
            'Kortingscode "Zomer10" is uit je winkelmandje gehaald: Kortingscode "Zomer10" is verlopen.',
        );
    });

    it.each([
        [
            'ZOMER',
            'Kortingscode "ZOMER" is uit je winkelmandje gehaald: kortingscode "Zomer10" werkt niet samen met een andere kortingscode.',
        ],
        [
            'ZOMER10',
            'Kortingscode "ZOMER10" is uit je winkelmandje gehaald: deze code werkt niet samen met een andere kortingscode.',
        ],
        [
            'points',
            'Je Mino Punten-korting is verwijderd: kortingscode "Zomer10" werkt niet samen met Mino Punten.',
        ],
    ])('names the code that stands alone, when %s goes', (gone, text) => {
        const problem = {
            code: 'coupon_stands_alone',
            values: { code },
        } as const;
        expect(removedCouponText(gone, problem, DUTCH)).toBe(text);
        expect(removedWelcomeText(problem, DUTCH)).toBe(
            'Je welkomstkorting is verwijderd: kortingscode "Zomer10" werkt niet samen met een andere kortingscode.',
        );
    });

    it('has own texts for the welcome offer', () => {
        expect(
            removedWelcomeText(
                {
                    code: 'coupon_minimum',
                    values: { amountCents: 1500, code },
                },
                DUTCH,
            ),
        ).toBe(
            'Je welkomstkorting geldt vanaf €15,00. Kom je daar weer boven, dan krijg je de korting vanzelf terug.',
        );
        expect(
            removedWelcomeText(
                { code: 'coupon_used', values: { code } },
                DUTCH,
            ),
        ).toBe(
            'De welkomstkorting geldt alleen voor je eerste online bestelling. We hebben de code verwijderd; controleer het nieuwe totaal en bestel opnieuw.',
        );
    });
});
