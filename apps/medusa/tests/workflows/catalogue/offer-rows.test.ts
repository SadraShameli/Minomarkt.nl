import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { beforeEach, describe, expect, it } from 'vitest';

import {
    readOffersInLists,
    readOffersOfVariants,
} from '~/workflows/catalogue/offer-rows';
import { readMedusaPrices } from '~/workflows/catalogue/write-price-change';

const NOW = new Date('2027-01-09T12:00:00.000Z');
const YESTERDAY = new Date('2027-01-08T12:00:00.000Z');
const TOMORROW = new Date('2027-01-10T12:00:00.000Z');

interface List {
    readonly ends_at: Date | null;
    readonly id: string;
    readonly price_list_rules: readonly object[];
    readonly starts_at: Date | null;
    readonly status: string;
    readonly title: string;
    readonly type: string;
}

const LIST: List = {
    ends_at: null,
    id: 'plist_1',
    price_list_rules: [],
    starts_at: null,
    status: 'active',
    title: 'Winteractie',
    type: 'sale',
};

const LINKS = [
    { price_set_id: 'pset_1', variant_id: 'variant_1' },
    { price_set_id: 'pset_2', variant_id: 'variant_2' },
];

interface Price {
    readonly amount: number | string;
    readonly currency_code: string;
    readonly id: string;
    readonly max_quantity: number | null;
    readonly min_quantity: number | null;
    readonly price_list: List | null;
    readonly price_rules: readonly object[];
    readonly price_set_id: string;
}

let prices: Price[];
let scope: MedusaContainer;

function price(changes: Partial<Price> = {}): Price {
    return {
        amount: 10,
        currency_code: 'eur',
        id: 'price_normal',
        max_quantity: null,
        min_quantity: null,
        price_list: null,
        price_rules: [],
        price_set_id: 'pset_1',
        ...changes,
    };
}

function offer(list: Partial<List> = {}, changes: Partial<Price> = {}): Price {
    return price({
        amount: 8,
        id: 'price_offer',
        price_list: { ...LIST, ...list },
        ...changes,
    });
}

async function readPrice(...stored: Price[]) {
    const rows = stored.map(({ amount, price_list }) => ({
        amount: String(amount),
        list: price_list && {
            endsAt: price_list.ends_at,
            startsAt: price_list.starts_at,
            status: price_list.status,
            type: price_list.type,
        },
        product_id: 'prod_of_variant_1',
        variant_id: 'variant_1',
    }));
    const database = { raw: async () => ({ rows }) };
    const found = await readMedusaPrices(
        { resolve: () => database } as unknown as MedusaContainer,
        ['variant_1'],
        NOW,
    );
    return found.get('variant_1');
}

beforeEach(() => {
    prices = [];
    const parts: Readonly<Record<string, unknown>> = {
        [ContainerRegistrationKeys.QUERY]: {
            graph: async ({
                filters,
            }: {
                filters: Record<string, string[]>;
            }) => ({
                data: LINKS.filter(
                    ({ price_set_id, variant_id }) =>
                        filters.price_set_id?.includes(price_set_id) ??
                        filters.variant_id?.includes(variant_id),
                ),
            }),
        },
        [Modules.PRICING]: {
            listPrices: async ({
                price_list_id,
                price_set_id,
            }: {
                price_list_id?: string[];
                price_set_id?: string[];
            }) =>
                prices.filter(
                    (one) =>
                        (price_list_id === undefined ||
                            price_list_id.includes('plist_1')) &&
                        (price_set_id?.includes(one.price_set_id) ?? true),
                ),
        },
    };
    scope = {
        resolve: (name: string) => parts[name],
    } as unknown as MedusaContainer;
});

describe('the price that counts', () => {
    it('is the normal one, in whole cents and with its dish', async () => {
        expect(await readPrice(price({ amount: '9.95' }))).toEqual({
            offers: [],
            priceCents: 995,
            productId: 'prod_of_variant_1',
        });
    });

    it.each([
        ['runs', {}, null, null],
        ['is planned', { starts_at: TOMORROW }, TOMORROW, null],
        ['ends tomorrow', { ends_at: TOMORROW }, null, TOMORROW],
    ])('has an offer that %s', async (_name, list, from, to) => {
        expect((await readPrice(price(), offer(list)))?.offers).toEqual([
            { from, offerCents: 800, to },
        ]);
    });

    it.each([
        ['a draft', offer({ status: 'draft' })],
        ['an override', offer({ type: 'override' })],
        ['an offer that has ended', offer({ ends_at: YESTERDAY })],
        ['an offer that ends now', offer({ ends_at: NOW })],
        ['an offer that is not lower', offer({}, { amount: 10 })],
    ])('leaves out %s', async (_name, stored) => {
        expect(await readPrice(price(), stored)).toMatchObject({
            offers: [],
            priceCents: 1000,
        });
    });

    it('is none without a normal price, also with an offer', async () => {
        expect(await readPrice()).toBeUndefined();
        expect(await readPrice(offer())).toBeUndefined();
    });
});

describe('the offers of a dish', () => {
    const read = () => readOffersOfVariants(scope, ['variant_1']);

    it('has every price with a list, with what a rule refuses', async () => {
        prices = [
            price(),
            offer(),
            offer(
                {
                    ends_at: YESTERDAY,
                    price_list_rules: [{}],
                    starts_at: YESTERDAY,
                    status: 'draft',
                    type: 'override',
                },
                {
                    amount: '12.5',
                    currency_code: 'usd',
                    id: 'price_strange',
                    min_quantity: 5,
                },
            ),
        ];
        expect(await read()).toEqual([
            {
                cents: 800,
                currency: 'eur',
                hasLimits: false,
                id: 'price_offer',
                list: {
                    endsAt: null,
                    hasRules: false,
                    id: 'plist_1',
                    startsAt: null,
                    status: 'active',
                    title: 'Winteractie',
                    type: 'sale',
                },
                variantId: 'variant_1',
            },
            {
                cents: 1250,
                currency: 'usd',
                hasLimits: true,
                id: 'price_strange',
                list: {
                    endsAt: YESTERDAY,
                    hasRules: true,
                    id: 'plist_1',
                    startsAt: YESTERDAY,
                    status: 'draft',
                    title: 'Winteractie',
                    type: 'override',
                },
                variantId: 'variant_1',
            },
        ]);
    });

    it.each([{ max_quantity: 5 }, { price_rules: [{}] }])(
        'has the limits of %o',
        async (limits) => {
            prices = [offer({}, limits)];
            expect((await read())[0]?.hasLimits).toBe(true);
        },
    );

    it('is empty without an offer', async () => {
        prices = [price()];
        expect(await read()).toEqual([]);
    });

    it('names the dish of every price in a list', async () => {
        prices = [
            offer(),
            offer({}, { id: 'price_other', price_set_id: 'pset_2' }),
            offer({}, { id: 'price_loose', price_set_id: 'pset_gone' }),
        ];
        const found = await readOffersInLists(scope, ['plist_1']);
        expect(found.map(({ variantId }) => variantId)).toEqual([
            'variant_1',
            'variant_2',
        ]);
    });
});
