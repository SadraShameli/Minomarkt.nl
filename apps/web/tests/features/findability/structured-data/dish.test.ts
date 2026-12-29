import type {
    Dish,
    DishReview,
    Package,
} from '@minomarkt/shared/shapes/catalogue';
import {
    CategoryKind,
    DishAvailability,
    DishUnit,
    PriceRule,
} from '@minomarkt/shared/values/catalogue';
import { Locale } from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

import { dishNode } from '~/features/findability/structured-data/dish';
import { packageNode } from '~/features/findability/structured-data/package';

import { facts as place, factsIn, SITE } from './facts';

const ADDRESS = '/gerecht/pizza-test/';

const categories = [
    { id: 'drinks', kind: CategoryKind.Drinks },
    { id: 'pizzas', kind: CategoryKind.Pizza },
    { id: 'sweets', kind: CategoryKind.Desserts },
    { id: 'toasties', kind: null },
];

const dish: Dish = {
    address: 'pizza-test',
    availability: DishAvailability.Available,
    categoryIds: ['pizzas'],
    choiceGroups: [],
    depositCents: 0,
    description: 'Een lange tekst.',
    extraDishIds: [],
    googleId: '501',
    hasChoices: false,
    hiddenFromList: false,
    id: 'dish-1',
    labels: [],
    name: 'Pizza Test',
    offer: null,
    onePerOrder: false,
    packaged: null,
    photo: null,
    photos: ['a', 'b', 'a'].map((name) => ({
        address: `/api/media/file/${name}.webp`,
        alternativeText: '',
        id: name,
    })),
    position: 0,
    preorder: null,
    priceCents: 950,
    priceFrom: false,
    requiredCents: 0,
    productNumber: null,
    rating: null,
    relatedButton: null,
    relatedText: '',
    relatedTitle: '',
    salesRank: null,
    searchDescription: '',
    searchTitle: '',
    titleLanguages: [],
    updatedAt: '2027-01-04T09:00:00.000Z',
    stock: null,
    tags: [],
    terms: [],
    text: 'Met kaas',
    unit: DishUnit.Piece,
    textIsIngredients: false,
    descriptionIsIngredients: false,
    usage: '',
    vatClass: null,
    weightGrams: 450,
};

function review(number: number, stars: DishReview['stars'] = 4): DishReview {
    return {
        answer: null,
        at: `2027-01-0${number}T23:30:00.000Z`,
        id: String(number),
        name: `Gast ${number}`,
        realBuyer: true,
        stars,
        text: `Lekker ${number}`,
    };
}

function nodeOf(changes: Partial<Dish>, reviews: DishReview[] = []) {
    return dishNode(
        {
            address: ADDRESS,
            categories,
            dish: { ...dish, ...changes },
            reviews,
        },
        place,
    );
}

describe('a dish for search engines', () => {
    it('has every field of today', () => {
        expect(nodeOf({})).toEqual({
            '@id': `${SITE}${ADDRESS}#product`,
            '@type': 'Product',
            brand: { '@type': 'Brand', name: 'Mino Grill & Pizza' },
            category: {
                '@type': 'CategoryCode',
                codeValue: '499988',
                inCodeSet:
                    'https://www.google.com/basepages/producttype/taxonomy-with-ids.en-US.txt',
            },
            description: 'Met kaas',
            image: [
                `${SITE}/api/media/file/a.webp`,
                `${SITE}/api/media/file/b.webp`,
            ],
            name: 'Pizza Test',
            offers: {
                '@type': 'Offer',
                availability: 'https://schema.org/InStock',
                hasMerchantReturnPolicy: {
                    '@type': 'MerchantReturnPolicy',
                    applicableCountry: 'NL',
                    returnPolicyCategory:
                        'https://schema.org/MerchantReturnNotPermitted',
                },
                price: '9.50',
                priceCurrency: 'EUR',
                seller: { '@id': `${SITE}/#restaurant` },
                shippingDetails: {
                    '@type': 'OfferShippingDetails',
                    doesNotShip: true,
                    shippingDestination: {
                        '@type': 'DefinedRegion',
                        addressCountry: 'NL',
                    },
                },
                url: `${SITE}${ADDRESS}`,
            },
            sku: '501',
            url: `${SITE}${ADDRESS}`,
            weight: {
                '@type': 'QuantitativeValue',
                unitCode: 'GRM',
                value: 450,
            },
        });
    });

    it.each([
        [DishAvailability.Available, 'InStock'],
        [DishAvailability.SoldOut, 'OutOfStock'],
        [DishAvailability.PreorderOpen, 'PreOrder'],
        [DishAvailability.PreorderFull, 'OutOfStock'],
        [DishAvailability.PreorderClosed, 'OutOfStock'],
    ])('says of %s that it is %s', (availability, state) => {
        expect(nodeOf({ availability })?.offers).toMatchObject({
            availability: `https://schema.org/${state}`,
        });
    });

    it('is left out without a price, as long as nobody reviewed it', () => {
        const unpriced = {
            availability: DishAvailability.NoPrice,
            priceCents: null,
        };
        expect(nodeOf(unpriced)).toBeNull();
        expect(nodeOf(unpriced, [review(1, null)])).toBeNull();
        const reviewed = nodeOf(unpriced, [review(1)]);
        expect(reviewed).not.toHaveProperty('offers');
        expect(reviewed?.review).toHaveLength(1);
    });

    it.each([
        ['drinks', '413'],
        ['sweets', '5750'],
        ['toasties', '499988'],
    ])('has the number of Google for %s', (id, codeValue) => {
        expect(nodeOf({ categoryIds: [id] })?.category).toMatchObject({
            codeValue,
        });
    });

    it.each([
        ['a sealed drink', { categoryIds: ['drinks'] }],
        ['packaged goods', { packaged: true }],
    ])('takes %s back within 14 days', (_name, changes) => {
        expect(nodeOf(changes)?.offers).toMatchObject({
            hasMerchantReturnPolicy: {
                merchantReturnDays: 14,
                returnMethod: 'https://schema.org/ReturnInStore',
                returnPolicyCategory:
                    'https://schema.org/MerchantReturnFiniteReturnWindow',
            },
        });
    });

    it('shows the last five reviews, and a score only with reviews', () => {
        const rating = { average: 4.25, count: 8 };
        const node = nodeOf(
            { rating },
            [1, 2, 3, 4, 5, 6].map((n) => review(n)),
        );
        expect(node?.aggregateRating).toMatchObject({
            ratingCount: 8,
            ratingValue: '4.3',
        });
        expect(node?.review).toHaveLength(5);
        expect(node?.review).toMatchObject([
            {
                author: { name: 'Gast 6' },
                datePublished: '2027-01-07',
                reviewBody: 'Lekker 6',
                reviewRating: { ratingValue: 4 },
            },
            {},
            {},
            {},
            {},
        ]);
        expect(nodeOf({ rating })).not.toHaveProperty('aggregateRating');
        expect(nodeOf({}, [review(1, null)])).not.toHaveProperty('review');
    });
});

describe('a dish in another language', () => {
    it('has its own address, and its photos at the only one', () => {
        const shown = { address: ADDRESS, categories, dish, reviews: [] };
        const url = `${SITE}/ar/dish/pizza-test/`;
        expect(dishNode(shown, factsIn(Locale.Arabic))).toMatchObject({
            '@id': `${url}#product`,
            image: [
                `${SITE}/api/media/file/a.webp`,
                `${SITE}/api/media/file/b.webp`,
            ],
            offers: { seller: { '@id': `${SITE}/#restaurant` }, url },
            url,
        });
    });
});

describe('a package for search engines', () => {
    const box: Package = {
        address: 'familiebox',
        available: true,
        description: '',
        dishesCents: 1900,
        googleId: '601',
        id: 'package-1',
        items: [{ dishId: dish.id, id: 'i1', pieces: 2, position: 0 }],
        name: 'Familiebox',
        photo: null,
        position: 0,
        price: { discountCents: 300, rule: PriceRule.FixedDiscount },
        priceCents: 1600,
        salesRank: null,
        requiredCents: 0,
        savingCents: 300,
        searchDescription: '',
        searchTitle: '',
        titleLanguages: [],
        updatedAt: '2027-01-04T09:00:00.000Z',
        squarePhoto: null,
        subtitle: 'Voor vier',
        unavailableDishIds: [],
    };

    function packageOf(changes: Partial<Package>, dishes: Dish[] = [dish]) {
        return packageNode(
            {
                address: '/pakketten/familiebox/',
                categories,
                dishes,
                shownPackage: { ...box, ...changes },
            },
            place,
        );
    }

    it('names its price and the price of the dishes apart', () => {
        expect(packageOf({})).toMatchObject({
            '@id': `${SITE}/pakketten/familiebox/#product`,
            description: 'Voor vier',
            offers: {
                availability: 'https://schema.org/InStock',
                price: '16.00',
                priceSpecification: {
                    price: '19.00',
                    priceType: 'https://schema.org/StrikethroughPrice',
                },
            },
            sku: '601',
        });
    });

    it('adds required choices to both prices', () => {
        expect(packageOf({ requiredCents: 200 })).toMatchObject({
            offers: { price: '18.00', priceSpecification: { price: '21.00' } },
        });
    });

    it('has one price when nothing is saved', () => {
        expect(packageOf({ priceCents: 1900 })?.offers).not.toHaveProperty(
            'priceSpecification',
        );
    });

    it('is sold out when a dish is not there', () => {
        expect(packageOf({ available: false })).toMatchObject({
            offers: { availability: 'https://schema.org/OutOfStock' },
        });
        expect(
            packageOf({}, [
                { ...dish, availability: DishAvailability.PreorderOpen },
            ]),
        ).toMatchObject({
            offers: { availability: 'https://schema.org/PreOrder' },
        });
    });

    it('says nothing about returns when only a part may go back', () => {
        const node = packageOf(
            {
                items: [
                    ...box.items,
                    { dishId: 'cola', id: 'i2', pieces: 1, position: 1 },
                ],
            },
            [
                dish,
                { ...dish, categoryIds: ['drinks'], id: 'cola', name: 'Cola' },
            ],
        );
        expect(node?.offers).not.toHaveProperty('hasMerchantReturnPolicy');
    });

    it.each([
        ['a price', { priceCents: null }, [dish]],
        ['one of its dishes', {}, []],
    ])('is left out without %s', (_name, changes, dishes) => {
        expect(packageOf(changes, dishes)).toBeNull();
    });
});
