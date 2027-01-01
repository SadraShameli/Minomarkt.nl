import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';

import { PACKAGE_TYPE } from '~/lib/hidden-products';
import { CHOICES_MODULE } from '~/modules/choices/index';
import { DISH_MODULE } from '~/modules/dish/index';
import { PACKAGES_MODULE } from '~/modules/packages/index';
import {
    readStoredCatalogue,
    readStoredNow,
    readStoredSale,
} from '~/workflows/menu/stored-catalogue';

vi.mock('~/workflows/catalogue/write-price-change', () => ({
    readMedusaPrices: async (_scope: unknown, ids: readonly string[]) => {
        priced.push(...ids);
        return new Map(
            ids.map((id) => [id, { offers, priceCents: 1000, productId: id }]),
        );
    },
}));

const NOW = new Date('2027-01-09T12:00:00.000Z');
const priced: string[] = [];
const offers: { from: Date | null; offerCents: number; to: null }[] = [];

const product = (id: string, type: string | null = null) => ({
    categories: [],
    description: null,
    dish_terms: [],
    handle: id,
    id,
    images: [],
    metadata: null,
    subtitle: null,
    tags: [],
    title: id,
    type: type === null ? null : { value: type },
    updated_at: NOW,
    variants: [{ id: `variant_${id}`, sku: null }],
    weight: null,
});

const GROUPS = [
    { group_id: 'sauce', product_id: 'soup' },
    { group_id: 'secret', product_id: 'draft' },
];

function shopWith(
    products: readonly ReturnType<typeof product>[],
    vat = Promise.resolve(null),
) {
    const wanted = (rows: readonly { readonly product_id: string }[]) =>
        vi.fn(async ({ product_id }: { product_id?: string[] }) =>
            rows.filter((row) => product_id?.includes(row.product_id) ?? true),
        );
    const listDishDetails = wanted([
        { product_id: 'soup' },
        { product_id: 'draft' },
    ]);
    const listPriceChanges = vi.fn(async () => [
        { variant_id: 'variant_soup' },
    ]);
    const asked: string[] = [];
    const parts: Record<string, unknown> = {
        [ContainerRegistrationKeys.QUERY]: {
            graph: async ({
                entity,
                fields,
            }: {
                entity: string;
                fields: string[];
            }) => {
                asked.push(entity, ...fields);
                return { data: entity === 'product' ? products : [] };
            },
        },
        [CHOICES_MODULE]: {
            listChoiceGroups: async () => [
                { id: 'sauce', title: ' FORMAAT ' },
                { id: 'secret', title: 'Saus' },
            ],
            listChoices: async () => [
                { group_id: 'sauce', id: 'mild', variant_id: 'variant_mild' },
                { group_id: 'secret', id: 'new', variant_id: 'variant_new' },
            ],
            listDishChoiceGroups: wanted(GROUPS),
            listDishChoices: wanted([]),
        },
        [DISH_MODULE]: {
            listDishDetails,
            listDishTerms: async () => [],
            listPriceChanges,
        },
        [PACKAGES_MODULE]: {
            listPackageDetails: wanted([
                { product_id: 'box' },
                { product_id: 'draft' },
            ]),
            listPackageItems: async () => {
                asked.push('packages');
                return [{ package_id: 'box' }, { package_id: 'draft' }];
            },
        },
        [ContainerRegistrationKeys.PG_CONNECTION]: {
            raw: async (
                question: string,
                about?: { onlyIds?: string[] | null },
            ) => {
                if (question.includes('from "product_type"')) {
                    asked.push(
                        ...question
                            .matchAll(/"(\w+)"/g)
                            .map(([, name = '']) => name),
                    );
                    const ids = about?.onlyIds;
                    return {
                        rows: products.filter(
                            ({ id }) => ids?.includes(id) ?? true,
                        ),
                    };
                }
                if (question.includes('"tax_rate_rule"')) {
                    asked.push('vat');
                    await vat;
                } else if (!question.includes('"inventory_level"')) {
                    asked.push('history');
                }
                return { rows: [] };
            },
        },
    };
    return {
        asked,
        listDishDetails,
        listPriceChanges,
        scope: {
            resolve: (name: string) => parts[name],
        } as unknown as MedusaContainer,
    };
}

beforeEach(() => {
    offers.length = 0;
    priced.length = 0;
});

describe('what is stored of the menu', () => {
    it('leaves out the rows of a dish that is not for sale', async () => {
        const { scope } = shopWith([
            product('soup'),
            product('box', PACKAGE_TYPE),
        ]);
        const stored = await readStoredCatalogue(scope, null, NOW);
        expect(stored.details).toEqual([{ product_id: 'soup' }]);
        expect(stored.dishGroups).toEqual([GROUPS[0]]);
        expect(stored.groups).toEqual([
            { id: 'sauce', is_size: true, title: ' FORMAAT ' },
        ]);
        expect(stored.packageDetails).toEqual([{ product_id: 'box' }]);
        expect(stored.packageItems).toEqual([{ package_id: 'box' }]);
    });

    it('reads and prices only the asked dishes with their choices', async () => {
        const { listDishDetails, scope } = shopWith([product('soup')]);
        const stored = await readStoredCatalogue(scope, null, NOW, ['soup']);
        expect(listDishDetails.mock.lastCall?.[0]).toEqual({
            product_id: ['soup'],
        });
        expect(stored.choices.map(({ id }) => id)).toEqual(['mild']);
        expect(priced.toSorted()).toEqual(['variant_mild', 'variant_soup']);
    });

    it('reads the prices without waiting for what only the menu shows', async () => {
        const vat = Promise.withResolvers<null>();
        const { scope } = shopWith([product('soup')], vat.promise);
        const reading = readStoredCatalogue(scope, null, NOW);
        await vi.waitFor(() => expect(priced).toContain('variant_soup'));
        vat.resolve(null);
        await reading;
    });

    it('reads the price history only for a dish with an offer, also one that still has to start', async () => {
        const later = new Date('2027-02-01T00:00:00.000Z');
        const { listPriceChanges, scope } = shopWith([product('soup')]);
        const before = await readStoredCatalogue(scope, null, NOW);
        expect(before.priceRows.size).toBe(0);
        expect(listPriceChanges).not.toHaveBeenCalled();

        offers.push({ from: later, offerCents: 800, to: null });
        const planned = await readStoredCatalogue(scope, null, NOW);
        expect(listPriceChanges).toHaveBeenCalledWith({
            variant_id: ['variant_soup'],
        });
        expect(planned.priceRows.get('variant_soup')).toHaveLength(1);
    });

    it('asks a sale nothing that only the menu shows', async () => {
        const { asked, scope } = shopWith([product('soup')]);
        const sale = await readStoredSale(scope, NOW, ['soup']);
        expect(asked).not.toContain('product_category');
        expect(asked).not.toContain('history');
        expect(asked).not.toContain('vat');
        expect(asked).not.toContain('packages');
        expect(sale.details).toEqual([{ product_id: 'soup' }]);
        expectTypeOf(sale).not.toHaveProperty('vatClasses');
        expectTypeOf(sale).not.toHaveProperty('versionMoments');
        expectTypeOf(sale).not.toHaveProperty('packageItems');
    });

    it('asks no words and no photos for the price of now', async () => {
        const { asked, scope } = shopWith([
            product('soup'),
            product('box', PACKAGE_TYPE),
        ]);
        const stored = await readStoredNow(scope, NOW);
        expect(stored.dishes.map(({ id }) => id)).toEqual(['soup']);
        expect(stored.packages.map(({ id }) => id)).toEqual(['box']);
        expect(stored.prices.get('variant_soup')?.priceCents).toBe(1000);
        for (const field of ['title', 'description', 'image']) {
            expect(asked).not.toContain(field);
        }
    });
});
