import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { takeTurns, type Turn } from '~/lib/do-each';
import { PACKAGE_TYPE } from '~/lib/hidden-products';
import { CHOICES_MODULE } from '~/modules/choices/index';
import { DISH_MODULE } from '~/modules/dish/index';
import { PACKAGES_MODULE } from '~/modules/packages/index';
import { readStoredCatalogue } from '~/workflows/menu/stored-catalogue';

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

function shopWith(products: readonly object[]) {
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
    const parts: Record<string, unknown> = {
        [ContainerRegistrationKeys.QUERY]: {
            graph: async ({ entity }: { entity: string }) => ({
                data: entity === 'product' ? products : [],
            }),
        },
        [CHOICES_MODULE]: {
            listChoiceGroups: async () => [{ id: 'sauce' }, { id: 'secret' }],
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
        [Modules.TAX]: { listTaxRateRules: async () => [] },
        [PACKAGES_MODULE]: {
            listPackageDetails: wanted([
                { product_id: 'box' },
                { product_id: 'draft' },
            ]),
            listPackageItems: async () => [
                { package_id: 'box' },
                { package_id: 'draft' },
            ],
        },
        [ContainerRegistrationKeys.PG_CONNECTION]: {
            raw: async () => ({ rows: [] }),
        },
    };
    return {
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
        const { scope } = shopWith([product('soup'), product('box', PACKAGE_TYPE)]);
        const stored = await readStoredCatalogue(scope, null, NOW);
        expect(stored.details).toEqual([{ product_id: 'soup' }]);
        expect(stored.dishGroups).toEqual([GROUPS[0]]);
        expect(stored.groups).toEqual([{ id: 'sauce' }]);
        expect(stored.packageDetails).toEqual([{ product_id: 'box' }]);
        expect(stored.packageItems).toEqual([{ package_id: 'box' }]);
    });

    it('reads and prices only the asked dishes with their choices', async () => {
        const { listDishDetails, scope } = shopWith([product('soup')]);
        const stored = await readStoredCatalogue(scope, null, NOW, ['soup']);
        expect(listDishDetails).toHaveBeenCalledWith({ product_id: ['soup'] });
        expect(stored.choices.map(({ id }) => id)).toEqual(['mild']);
        expect(priced.toSorted()).toEqual(['variant_mild', 'variant_soup']);
    });

    it('takes the turns of the one who asks', async () => {
        const { scope } = shopWith([product('soup')]);
        const turns = takeTurns(3);
        let busy = 0;
        let busiest = 0;
        const turn: Turn = (work) =>
            turns(async () => {
                busy += 1;
                busiest = Math.max(busiest, busy);
                const answer = await work();
                busy -= 1;
                return answer;
            });
        await readStoredCatalogue(scope, null, NOW, null, turn);
        expect(busiest).toBe(3);
        expect(busy).toBe(0);
    });

    it('reads the price history only for a dish in an offer', async () => {
        const later = new Date(NOW.getTime() + 1000);
        offers.push({ from: later, offerCents: 800, to: null });
        const { listPriceChanges, scope } = shopWith([product('soup')]);
        const before = await readStoredCatalogue(scope, null, NOW);
        expect(before.priceRows.size).toBe(0);
        expect(listPriceChanges).not.toHaveBeenCalled();

        const during = await readStoredCatalogue(scope, null, later);
        expect(listPriceChanges).toHaveBeenCalledWith({
            variant_id: ['variant_soup'],
        });
        expect(during.priceRows.get('variant_soup')).toHaveLength(1);
    });
});
