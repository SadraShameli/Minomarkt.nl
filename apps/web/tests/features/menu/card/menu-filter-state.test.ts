import { DishLabel } from '@minomarkt/shared/values/catalogue';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { createLoader, createSerializer } from 'nuqs/server';
import { describe, expect, it } from 'vitest';

import { cardCategories } from '~/features/menu/card/card-data';
import {
    cardResult,
    filterCard,
    isFiltering,
    MENU_FILTER_KEYS,
    MENU_FILTER_PARSERS,
    pressLabel,
} from '~/features/menu/card/menu-filter-state';

import { MENU } from '../catalogue/examples';

const { Spicy, Vegetarian } = DishLabel;
const CATEGORIES = cardCategories(
    MENU,
    { categories: null, showsAllergens: false, showsIngredients: true },
    'nl',
);
const OPTIONS = { urlKeys: MENU_FILTER_KEYS };

describe('the address of the card', () => {
    const read = createLoader(MENU_FILTER_PARSERS, OPTIONS);
    const write = createSerializer(MENU_FILTER_PARSERS, OPTIONS);

    it('gives back what was chosen', () => {
        const chosen = { labels: [Vegetarian, Spicy], word: 'döner & kaas' };
        const address = write('/menu/', chosen);
        const { search } = new URL(address, 'https://shop.example.test');
        expect(read(search)).toEqual(chosen);
        expect(write('/menu/', { labels: [], word: '' })).toBe('/menu/');
    });

    it('ignores a label that does not exist', () => {
        expect(read('?_menu_labels=lekker,spicy').labels).toEqual([Spicy]);
    });
});

it('presses a label on and off, in one order', () => {
    expect(pressLabel([Spicy], Vegetarian)).toEqual([Vegetarian, Spicy]);
    expect(pressLabel([Vegetarian, Spicy], Vegetarian)).toEqual([Spicy]);
});

describe('the dishes that stay', () => {
    const namesFor = (foundIds: string[] | null, labels: DishLabel[] = []) =>
        filterCard(CATEGORIES, { foundIds, labels }).map(
            ({ address, dishes }) => [address, dishes.map(({ id }) => id)],
        );

    it('fit the word and every label, without empty categories', () => {
        expect(namesFor(['cola', 'wrap-kip'])).toEqual([
            ['wraps-en-broodjes', ['wrap-kip']],
            ['drinken', ['cola']],
        ]);
        expect(namesFor(['cola', 'wrap-kip'], [Spicy])).toEqual([
            ['wraps-en-broodjes', ['wrap-kip']],
        ]);
        expect(namesFor(null, [Spicy, Vegetarian])).toEqual([]);
        expect(namesFor([])).toEqual([]);
    });

    it('are all of them without a wish', () => {
        expect(isFiltering({ foundIds: null, labels: [] })).toBe(false);
        expect(isFiltering({ foundIds: [], labels: [] })).toBe(true);
        expect(filterCard(CATEGORIES, { foundIds: null, labels: [] })).toEqual(
            CATEGORIES,
        );
    });
});

it.each([
    [['cola'], [], '1 gerecht', 'Wis zoekwoord'],
    [['cola', 'ayran'], [], '2 gerechten', 'Wis zoekwoord'],
    [null, [Spicy], '2 gerechten', 'Wis filters'],
])('counts %o with %o', (foundIds, labels, text, clearLabel) => {
    const filter = { foundIds, labels };
    expect(
        cardResult(
            filterCard(CATEGORIES, filter),
            filter,
            translatorIn('nl', 'common'),
        ),
    ).toMatchObject({
        clearLabel,
        text,
    });
});
