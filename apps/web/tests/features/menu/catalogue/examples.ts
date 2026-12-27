import type {
    Category,
    Dish,
    Menu,
    Package,
} from '@minomarkt/shared/shapes/catalogue';
import type { Term } from '@minomarkt/shared/shapes/choices';
import {
    CategoryKind,
    DishAvailability,
    DishLabel,
    DishUnit,
    PriceRule,
    TermKind,
} from '@minomarkt/shared/values/catalogue';
import { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';

import { catalogueBook } from '~/features/menu/catalogue/selection';

export function makeTerm(kind: TermKind, address: string): Term {
    return {
        address,
        id: `${kind}-${address}`,
        kind,
        name: address,
        position: 0,
        text: '',
    };
}

export function makeCategory(
    address: string,
    name: string,
    kind: CategoryKind | null,
): Category {
    return {
        address,
        bestSoldDishIds: [],
        hiddenPlaces: [],
        homePosition: null,
        id: address,
        parentId: null,
        kind,
        name,
        photo: null,
        position: 0,
        searchDescription: '',
        titleLanguages: [],
        searchTitle: '',
        shortName: name,
        text: '',
        updatedAt: '2027-01-02T09:00:00.000Z',
    };
}

export function makeDish(id: string, values: Partial<Dish> = {}): Dish {
    return {
        address: id,
        availability: DishAvailability.Available,
        categoryIds: [],
        choiceGroups: [],
        depositCents: 0,
        description: '',
        extraDishIds: [],
        googleId: id,
        hasChoices: false,
        hiddenFromList: false,
        id,
        labels: [],
        name: id,
        offer: null,
        onePerOrder: false,
        packaged: null,
        photo: null,
        photos: [],
        position: 0,
        preorder: null,
        priceCents: 1000,
        priceFrom: false,
        productNumber: null,
        rating: null,
        relatedButton: null,
        relatedText: '',
        relatedTitle: '',
        salesRank: null,
        searchDescription: '',
        titleLanguages: [],
        searchTitle: '',
        stock: null,
        tags: [],
        terms: [],
        text: '',
        unit: DishUnit.Piece,
        updatedAt: '2027-01-02T09:00:00.000Z',
        textIsIngredients: false,
        descriptionIsIngredients: false,
        usage: '',
        vatClass: null,
        weightGrams: null,
        ...values,
    };
}

export function makePackage(
    id: string,
    dishIds: readonly string[],
    values: Partial<Package> = {},
): Package {
    return {
        address: id,
        available: true,
        description: '',
        dishesCents: 2000,
        googleId: id,
        id,
        items: dishIds.map((dishId, position) => ({
            dishId,
            id: `${id}-${dishId}`,
            pieces: 1,
            position,
        })),
        name: id,
        photo: null,
        position: 0,
        price: { rule: PriceRule.Sum },
        priceCents: 2000,
        salesRank: null,
        savingCents: 0,
        searchDescription: '',
        titleLanguages: [],
        searchTitle: '',
        squarePhoto: null,
        subtitle: '',
        unavailableDishIds: [],
        updatedAt: '2027-01-02T09:00:00.000Z',
        ...values,
    };
}

const CHICKEN = makeTerm(TermKind.Ingredient, 'kip');
export const CHEESE = makeTerm(TermKind.Ingredient, 'kaas');
export const GLUTEN = makeTerm(TermKind.Allergen, 'gluten');
export const MILK = makeTerm(TermKind.Allergen, 'melk');
const VEGETARIAN = makeTerm(TermKind.Diet, 'vegetarisch');

const SPICY = {
    address: 'pittig',
    id: 'tag-pittig',
    name: 'Pittig',
    titleLanguages: [],
};

export const MENU: Menu = {
    categories: [
        makeCategory('pizza', "Pizza's", CategoryKind.Pizza),
        makeCategory('kip-pizza-s', "Kip pizza's", CategoryKind.Pizza),
        makeCategory('wraps-en-broodjes', 'Wraps', CategoryKind.Wraps),
        makeCategory(
            'turkse-pizza-s',
            "Turkse pizza's",
            CategoryKind.TurkishPizza,
        ),
        makeCategory('drinken', 'Drinken', CategoryKind.Drinks),
        makeCategory('nagerechten', 'Nagerechten', CategoryKind.Desserts),
        makeCategory('seizoen', 'Seizoen', null),
    ],
    dishes: [
        makeDish('margherita', {
            categoryIds: ['pizza'],
            labels: [DishLabel.Vegetarian],
            terms: [CHEESE, GLUTEN, MILK, VEGETARIAN],
        }),
        makeDish('pizza-kip', {
            categoryIds: ['kip-pizza-s'],
            labels: [DishLabel.Spicy],
            tags: [SPICY],
            terms: [CHEESE, CHICKEN, GLUTEN, MILK],
        }),
        makeDish('wrap-kip', {
            categoryIds: ['wraps-en-broodjes'],
            labels: [DishLabel.Spicy],
            tags: [SPICY],
            terms: [CHICKEN, GLUTEN],
        }),
        makeDish('lahmacun', {
            categoryIds: ['turkse-pizza-s'],
            terms: [GLUTEN],
        }),
        makeDish('ayran', { categoryIds: ['drinken'], terms: [MILK] }),
        makeDish('cola', { categoryIds: ['drinken'] }),
        makeDish('baklava', { categoryIds: ['nagerechten'], terms: [GLUTEN] }),
        makeDish('geheim', {
            categoryIds: ['pizza'],
            hiddenFromList: true,
            terms: [CHICKEN],
        }),
    ],
    packages: [],
    terms: [CHICKEN, CHEESE, GLUTEN, MILK, VEGETARIAN],
};

export const BOOK = catalogueBook(
    MENU,
    [
        { from: '/product-category/dranken/', id: 'drinken' },
        { from: '/kennisbank/oud/', id: 'pizza' },
    ],
    '/producten/',
    Locale.Dutch,
);

export const WORDS = {
    labels: translatorIn(Locale.Dutch, 'common.dish.labels'),
    locale: Locale.Dutch,
    t: translatorIn(Locale.Dutch, 'menu.catalogue'),
};
