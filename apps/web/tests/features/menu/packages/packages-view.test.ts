import type { Menu } from '@minomarkt/shared/shapes/catalogue';
import { CategoryKind } from '@minomarkt/shared/values/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import { packagesBase } from '~/features/menu/packages/packages-base';
import {
    type PackagesView,
    packagesView,
} from '~/features/menu/packages/packages-view';

import {
    makeCategory,
    makeDish,
    makePackage,
    MENU,
} from '../catalogue/examples';

function wordsIn(locale: Locale) {
    return {
        common: translatorIn(locale, 'common'),
        kinds: translatorIn(locale, 'dish.kinds'),
        locale,
        t: translatorIn(locale, 'menu'),
    };
}

const DUTCH = wordsIn('nl');

const PACKAGES: Menu = {
    ...MENU,
    categories: [
        ...MENU.categories,
        makeCategory('burgers', 'Burgers', CategoryKind.Burgers),
    ],
    dishes: [
        ...MENU.dishes,
        makeDish('patat', { categoryIds: ['burgers'], name: 'Patat' }),
        makeDish('kipburger', {
            categoryIds: ['burgers'],
            name: 'Kipburger',
        }),
        makeDish('doner', {
            categoryIds: ['wraps-en-broodjes'],
            name: 'Döner’s trots',
        }),
    ],
    packages: [
        makePackage('duo', ['margherita', 'cola'], { name: 'Voor twee' }),
        makePackage('snack', ['patat', 'cola'], { name: 'Snackpakket' }),
        makePackage('feest', ['margherita', 'patat', 'cola', 'doner'], {
            description: 'Een feest voor twee gezinnen.',
            name: 'Feest',
        }),
    ],
};

function viewOf(
    menu: Menu,
    parameters: Record<string, string | string[]>,
    words = DUTCH,
): PackagesView {
    return packagesView(packagesBase(menu, words), parameters, words);
}

function idsFor(parameters: Record<string, string | string[]>): string[] {
    return viewOf(PACKAGES, parameters).packages.map(
        ({ id }) => id,
    );
}

function choicesFor(parameters: Record<string, string>, menu: Menu = PACKAGES) {
    return viewOf(menu, parameters).choices;
}

describe('the packages of an address', () => {
    it.each<[Record<string, string | string[]>, string[]]>([
        [{}, ['duo', 'snack', 'feest']],
        [{ categorie: 'pizza' }, ['duo', 'feest']],
        [{ categorie: 'pizza,burgers' }, ['feest']],
        [{ categorie: 'onbekend,drinken' }, ['duo', 'snack', 'feest']],
        [{ zoek: 'twee' }, ['duo', 'feest']],
        [{ zoek: "DONER'S" }, ['feest']],
        [{ zoek: 'patat', categorie: 'pizza' }, ['feest']],
        [{ zoek: 'niets' }, []],
    ])('%o', (parameters, expected) => {
        expect(idsFor(parameters)).toEqual(expected);
    });
});

describe('the choices', () => {
    it('are only categories that narrow the list, by name', () => {
        expect(choicesFor({}).map(({ label }) => label)).toEqual([
            'Alles',
            'Patat en snacks',
            "Pizza's",
            'Wraps',
        ]);
    });

    it('name burgers when a package holds one', () => {
        const menu: Menu = {
            ...PACKAGES,
            packages: [
                ...PACKAGES.packages,
                makePackage('burger', ['kipburger']),
            ],
        };
        expect(choicesFor({}, menu).map(({ label }) => label)).toContain(
            'Burgers',
        );
    });

    it('switch off what gives nothing and lead to the next address', () => {
        const choices = choicesFor({
            categorie: 'pizza',
            zoek: 'voor twee',
        });
        const wraps = choices.find(({ label }) => label === 'Wraps');
        expect(wraps?.isAvailable).toBe(true);
        expect(decodeURIComponent(wraps?.url ?? '').replace('+', ' ')).toBe(
            '/pakketten/?zoek=voor twee&categorie=wraps-en-broodjes',
        );
        expect(
            choicesFor({ zoek: 'snackpakket' }).find(
                ({ label }) => label === "Pizza's",
            )?.isAvailable,
        ).toBe(false);
    });
});

it('draws every choice, with its own dish first in the bag', () => {
    const drawn = choicesFor({}).map(({ drawing, packed }) => [
        drawing,
        packed,
    ]);
    expect(drawn).toEqual([
        ['takeaway', ['dish-pizza', 'fries', 'can', 'dish-wrap']],
        ['fries', ['fries', 'can', 'dish-pizza', 'dish-wrap']],
        ['dish-pizza', ['dish-pizza', 'can', 'fries', 'dish-wrap']],
        ['dish-wrap', ['dish-wrap', 'dish-pizza', 'fries', 'can']],
    ]);
});

it('keeps the other choices open next to the chosen one', () => {
    const choices = choicesFor({ categorie: 'wraps-en-broodjes' });
    expect(choices.every(({ isAvailable }) => isAvailable)).toBe(true);
    expect(
        choices.filter(({ isActive }) => isActive).map(({ value }) => value),
    ).toEqual(['wraps-en-broodjes']);
});

it('shows 12 on a page, and the last page for one that is too high', () => {
    const packages = Array.from({ length: 14 }, (_, index) =>
        makePackage(`p${index}`, ['cola']),
    );
    const view = viewOf({ ...PACKAGES, packages }, { pagina: '7' });
    expect(view).toMatchObject({ count: '14 pakketten', page: 2 });
    expect(view.packages).toHaveLength(2);
    expect(view.addresses).toEqual(['/pakketten/', '/pakketten/?pagina=2']);
});

it.each([
    [{ zoek: 'niets' }, 'Probeer een ander woord.', 'Wis zoekwoord'],
    [
        { categorie: 'pizza', zoek: 'niets' },
        'Probeer een ander woord of wis de filters.',
        'Wis filters',
    ],
])('advises for %o', (parameters, advice, clearLabel) => {
    expect(viewOf(PACKAGES, parameters)).toMatchObject({
        advice,
        clearLabel,
        isFiltered: true,
    });
});

it.each<[Locale, string]>([
    ['en', '3 meal deals'],
    ['de', '3 Pakete'],
    ['tr', '3 fırsat menüsü'],
    ['ar', '3 باقات'],
    ['fa', '3 پک'],
    ['pl', '3 zestawy'],
    ['uk', '3 набори'],
])('counts in %s', (locale, count) => {
    expect(viewOf(PACKAGES, {}, wordsIn(locale)).count).toBe(count);
});
