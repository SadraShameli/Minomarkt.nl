import type { Menu } from '@minomarkt/shared/shapes/catalogue';
import { DishLabel } from '@minomarkt/shared/values/catalogue';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import {
    aboutPhoto,
    emptyNotice,
    fittingPackages,
    splitText,
} from '~/features/menu/catalogue/catalogue-texts';
import { chosenFilters } from '~/features/menu/catalogue/category-rows';
import {
    EVERYTHING,
    type Selection,
} from '~/features/menu/catalogue/selection';

import { BOOK, makeDish, makePackage, MENU, WORDS } from './examples';

describe('the text of a category', () => {
    it.each([
        ['', '', []],
        ['Zonder punt', 'Zonder punt', []],
        [
            'Vers uit de oven! Elke dag.\n\nOok om 21.30 uur.',
            'Vers uit de oven!',
            ['Elke dag.', 'Ook om 21.30 uur.'],
        ],
    ])('%j starts with "%s"', (text, first, rest) => {
        expect(splitText(text)).toEqual({ first, rest });
    });
});

describe('an empty list', () => {
    const noticeFor = (change: Partial<Selection>, isAnswered = true) => {
        const selection = { ...EVERYTHING, ...change };
        return emptyNotice(
            selection,
            chosenFilters(selection, [], BOOK, WORDS.labels),
            isAnswered,
            BOOK,
            translatorIn('nl', 'menu'),
            translatorIn('nl', 'common'),
        );
    };

    it('clears only the word when only a word was asked', () => {
        expect(noticeFor({ categories: ['pizza'], word: 'sushi' })).toEqual({
            clearLabel: 'Wis zoekwoord',
            text: 'Probeer een ander woord.',
            title: 'Geen gerechten gevonden',
            url: '/product-category/pizza/',
        });
    });

    it('clears everything when filters are chosen', () => {
        const { Spicy } = DishLabel;
        expect(noticeFor({ labels: [Spicy], word: 'sushi' })).toMatchObject({
            clearLabel: 'Wis filters',
            text: 'Probeer een ander woord of minder filters.',
            url: '/producten/',
        });
        expect(noticeFor({ labels: [Spicy] }).text).toBe(
            'Probeer minder filters of bekijk een andere categorie.',
        );
    });

    it('says that the search does not work', () => {
        expect(noticeFor({ word: 'pizza' }, false)).toMatchObject({
            text: 'Probeer het zo nog eens, of kies een categorie.',
            title: 'Zoeken lukt nu even niet',
        });
    });
});

describe('the packages below the list', () => {
    const menu: Menu = {
        ...MENU,
        packages: [
            makePackage('drinks', ['cola', 'ayran']),
            makePackage('pizza', ['margherita', 'cola']),
            makePackage('wrap', ['wrap-kip']),
        ],
    };
    const idsFor = (categories: string[], chosen: string[] = []) =>
        fittingPackages(menu, chosen, { ...EVERYTHING, categories }).map(
            ({ id }) => id,
        );

    it('hold a dish of the category, or are all of them', () => {
        expect(idsFor(['drinken'])).toEqual(['drinks', 'pizza']);
        expect(idsFor([])).toEqual(['drinks', 'pizza', 'wrap']);
        expect(idsFor(['nagerechten'])).toEqual(['drinks', 'pizza', 'wrap']);
    });

    it('follow the choice and order of the block', () => {
        expect(idsFor([], ['wrap', 'weg', 'drinks'])).toEqual([
            'wrap',
            'drinks',
        ]);
    });
});

it('shows a dish of the place, or the favourite', () => {
    const photo = { address: '/a.webp', alternativeText: '', id: 'a' };
    const own = makeDish('own', { photo });
    const loved = makeDish('loved', {
        photo: { ...photo, id: 'b' },
        salesRank: 1,
    });
    const listed = [own, makeDish('bare', { salesRank: 0 }), loved];
    expect(aboutPhoto(listed, [own], true)?.id).toBe('a');
    expect(aboutPhoto(listed, [own], false)?.id).toBe('b');
    expect(aboutPhoto(listed, [], true)?.id).toBe('b');
    expect(aboutPhoto([], [], false)).toBeNull();
});
