import type { Category, Dish } from '@minomarkt/shared/shapes/catalogue';
import { DishAvailability, DishUnit } from '@minomarkt/shared/values/catalogue';
import { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import { clearLabel, emptyAdvice } from '~/features/account/list/list-words';
import {
    askedSaved,
    savedListAddress,
    savedListOf,
} from '~/features/account/saved/saved-list';

const t = translatorIn(Locale.Dutch, 'account');
const common = translatorIn(Locale.Dutch, 'common');

function dish(id: string, name: string, changes: Partial<Dish> = {}): Dish {
    return {
        address: id,
        availability: DishAvailability.Available,
        categoryIds: ['cat-pizza'],
        choiceGroups: [],
        depositCents: 0,
        googleId: id,
        hasChoices: false,
        hiddenFromList: false,
        id,
        labels: [],
        name,
        offer: null,
        onePerOrder: false,
        photo: null,
        position: 1,
        preorder: null,
        priceCents: 950,
        priceFrom: false,
        requiredCents: 0,
        rating: null,
        terms: [],
        text: '',
        unit: DishUnit.Piece,
        ...changes,
    } as Dish;
}

function category(id: string, name: string, position: number): Category {
    return { address: name.toLowerCase(), id, name, position } as Category;
}

const MENU = {
    categories: [
        category('cat-drinks', 'Drinken', 2),
        category('cat-pizza', 'Pizza', 1),
        category('cat-wraps', 'Wraps', 3),
    ],
    dishes: [
        dish('margherita', 'Pizza Margherita'),
        dish('jalapeno', 'Pizza Jalapeño', {
            availability: DishAvailability.SoldOut,
        }),
        dish('cola', 'Cola', { categoryIds: ['cat-drinks'] }),
        dish('hidden', 'Verborgen', { hiddenFromList: true }),
        dish('wrap', 'Wrap', { categoryIds: ['cat-wraps'] }),
    ],
};
const SAVED = ['cola', 'gone', 'hidden', 'jalapeno', 'margherita'];

function listOf(params: Record<string, string> = {}, saved = SAVED) {
    return savedListOf(t, MENU, saved, askedSaved(params));
}

const idsOf = ({ dishes }: ReturnType<typeof listOf>) =>
    dishes.map(({ id }) => id);

describe('saved dishes', () => {
    it('keeps the order of saving and leaves out what is gone', () => {
        const list = listOf();
        expect(idsOf(list)).toEqual(['cola', 'jalapeno', 'margherita']);
        expect(list.isEmpty).toBe(false);
        expect(list.total).toBe(3);
    });

    it('is empty when nothing that was saved exists any more', () => {
        expect(listOf({}, ['gone', 'hidden']).isEmpty).toBe(true);
    });

    it('finds every word without looking at accents or capitals', () => {
        expect(idsOf(listOf({ zoek: 'JALAPENO pizza' }))).toEqual(['jalapeno']);
        expect(listOf({ zoek: 'kapsalon' })).toMatchObject({
            isEmpty: false,
            total: 0,
        });
    });

    it('names only kinds that are saved and closes those not found', () => {
        const { choices } = listOf({ zoek: 'pizza' });
        expect(
            choices.map(({ isAvailable, label }) => [label, isAvailable]),
        ).toEqual([
            ['Alles', true],
            ['Pizza', true],
            ['Drinken', false],
        ]);
    });

    it('keeps the word in the address of a kind', () => {
        const list = listOf({ soort: 'pizza', zoek: 'pizza' });
        expect(idsOf(list)).toEqual(['jalapeno', 'margherita']);
        expect(list.choices[1]).toMatchObject({
            isActive: true,
            url: '/account/verlanglijst/?zoek=pizza&soort=pizza',
        });
    });

    it('ignores an unknown kind and a wrong page', () => {
        expect(listOf({ pagina: 'twee', soort: 'burgers' }).question).toEqual({
            kind: '',
            page: 1,
            word: '',
        });
    });

    it('goes to the last page when a page is too high', () => {
        const dishes = Array.from({ length: 11 }, (_, place) =>
            dish(`dish-${place}`, `Gerecht ${place}`),
        );
        const list = savedListOf(
            t,
            { ...MENU, dishes },
            dishes.map(({ id }) => id),
            askedSaved({ pagina: '9' }),
        );
        expect(list.pages).toBe(2);
        expect(list.question.page).toBe(2);
        expect(idsOf(list)).toEqual(['dish-9', 'dish-10']);
        expect(savedListAddress(list.question)).toBe(
            '/account/verlanglijst/?pagina=2',
        );
    });

    it.each([
        ['', 'pizza', 'Probeer een ander woord.', 'Wis zoekwoord'],
        [
            'pizza',
            'cola',
            'Probeer een ander woord of wis de filters.',
            'Wis filters',
        ],
        ['pizza', '', 'Kies een ander filter.', 'Wis filters'],
    ])('advises for kind "%s" and word "%s"', (kind, word, text, label) => {
        const question = { kind, page: 1, word };
        expect(emptyAdvice(t, question)).toBe(text);
        expect(clearLabel(common, question)).toBe(label);
    });
});
