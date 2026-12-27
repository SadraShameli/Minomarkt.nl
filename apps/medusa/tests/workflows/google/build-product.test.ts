import { makeDish } from '@minomarkt/medusa/tests/workflows/menu/examples';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import {
    CategoryKind,
    DishAvailability,
} from '@minomarkt/shared/values/catalogue';
import { describe, expect, it } from 'vitest';

import {
    buildProduct,
    type ProductSource,
} from '~/workflows/google/build-product';

const NOW = new Date('2027-01-09T12:00:00.000Z');
const START = new Date('2027-01-10T00:00:00.000Z');
const END = new Date('2027-01-12T00:00:00.000Z');

function sourceOf(
    dish: Partial<Dish> = {},
    values: Partial<ProductSource> = {},
): ProductSource {
    return {
        categories: [],
        dish: makeDish('dish_1', {
            address: 'pizza-voorbeeld',
            name: 'Pizza Voorbeeld',
            ...dish,
        }),
        googleId: '123',
        now: NOW,
        offers: [],
        siteAddress: 'https://example.test',
        ...values,
    };
}

function attributesOf(...source: Parameters<typeof sourceOf>) {
    return buildProduct(sourceOf(...source)).productAttributes;
}

describe('a dish for Merchant Center', () => {
    it('keeps its number and gives the same entry each time', () => {
        const product = buildProduct(sourceOf());
        expect(product).toEqual(buildProduct(sourceOf()));
        expect(product).toMatchObject({
            contentLanguage: 'nl',
            feedLabel: 'NL',
            offerId: 'gla_123',
            productAttributes: {
                link: 'https://example.test/gerecht/pizza-voorbeeld/',
                price: { amountMicros: '10000000', currencyCode: 'EUR' },
            },
        });
    });

    it('is known by its id, not its name, when it has no price', () => {
        expect(() => attributesOf({ priceCents: null })).toThrow(
            /^Dish dish_1 has no price for Google$/,
        );
    });

    it('takes the short text without a long one', () => {
        expect(attributesOf({ text: 'kaas, tomaat' }).description).toBe(
            'kaas, tomaat',
        );
        expect(
            attributesOf({ description: 'x '.repeat(4000), text: 'kaas' })
                .description.length,
        ).toBeLessThanOrEqual(5000);
    });

    it('sends the first photo and ten others', () => {
        const photos = Array.from({ length: 12 }, (_, index) => ({
            address: `/photo-${index}.jpg`,
            alternativeText: '',
            id: String(index),
        }));
        const attributes = attributesOf({ photos });
        expect(attributes.imageLink).toBe('https://example.test/photo-0.jpg');
        expect(attributes.additionalImageLinks).toHaveLength(10);
        expect(attributesOf()).not.toHaveProperty('imageLink');
    });

    it('names each category with its parents', () => {
        const kind = null;
        expect(
            attributesOf(
                {},
                {
                    categories: [
                        { kind, name: 'Pizza', parentNames: ['Oven'] },
                        { kind, name: 'Populair', parentNames: [] },
                    ],
                },
            ).productTypes,
        ).toEqual(['Oven > Pizza', 'Populair']);
    });

    it.each([
        [DishAvailability.Available, 'IN_STOCK'],
        [DishAvailability.SoldOut, 'OUT_OF_STOCK'],
        [DishAvailability.PreorderFull, 'OUT_OF_STOCK'],
    ])('that is %s is %s', (availability, expected) => {
        expect(attributesOf({ availability }).availability).toBe(expected);
    });

    it('counts a required choice that costs money, as the page does', () => {
        const offers = [{ from: null, offerCents: 750, to: null }];
        expect(attributesOf({ requiredCents: 100 }, { offers })).toMatchObject({
            price: { amountMicros: '11000000' },
            salePrice: { amountMicros: '8500000' },
        });
    });

    it('sends a planned offer with its dates', () => {
        const offers = [{ from: START, offerCents: 750, to: END }];
        expect(attributesOf({}, { offers })).toMatchObject({
            price: { amountMicros: '10000000' },
            salePrice: { amountMicros: '7500000' },
            salePriceEffectiveDate: {
                endTime: END.toISOString(),
                startTime: START.toISOString(),
            },
        });
    });

    it('sends an offer without an end only while it runs', () => {
        const offers = [{ from: START, offerCents: 750, to: null }];
        expect(attributesOf({}, { offers })).not.toHaveProperty('salePrice');
        const running = attributesOf({}, { now: START, offers });
        expect(running.salePrice?.amountMicros).toBe('7500000');
        expect(running).not.toHaveProperty('salePriceEffectiveDate');
    });

    it('takes back a sealed drink and no fresh food', () => {
        const drinks = [
            { kind: CategoryKind.Drinks, name: 'Dranken', parentNames: [] },
        ];
        expect(attributesOf({}, { categories: drinks }).returns).toEqual([
            expect.objectContaining({
                windowDays: '14',
                windowType: 'FINITE_RETURN_WINDOW',
            }),
        ]);
        expect(attributesOf().returns).toEqual([
            { countries: ['NL'], windowType: 'NO_RETURNS' },
        ]);
    });
});
