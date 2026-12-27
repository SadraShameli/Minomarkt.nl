import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { HiddenProduct } from '@minomarkt/medusa/src/lib/hidden-products';
import makeShopBase from '@minomarkt/medusa/src/migration-scripts/shop-base';
import { MOLLIE_PROVIDER_ID } from '@minomarkt/medusa/src/modules/mollie/index';
import { VatClass } from '@minomarkt/shared/values/order';
import { like } from '@minomarkt/tests/like';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';

const BASE = {
    api_key: ['id', 'type', 'sales_channels.id'],
    price_preference: ['id', 'attribute', 'is_tax_inclusive'],
    product: [
        'id',
        'handle',
        'shipping_profile.id',
        'variants.id',
        'variants.manage_inventory',
    ],
    region: [
        'id',
        'automatic_taxes',
        'countries.iso_2',
        'currency_code',
        'payment_providers.id',
    ],
    sales_channel: ['id', 'stock_locations.id'],
    shipping_option: [
        'id',
        'prices.amount',
        'prices.currency_code',
        'provider_id',
        'service_zone.fulfillment_set.location.id',
        'service_zone.fulfillment_set.type',
        'shipping_profile_id',
    ],
    shipping_profile: ['id'],
    stock_location: ['id', 'address.country_code'],
    store: [
        'id',
        'default_location_id',
        'default_region_id',
        'default_sales_channel_id',
        'supported_currencies.currency_code',
        'supported_currencies.is_default',
    ],
    tax_rate: ['id', 'code', 'is_default', 'rate'],
    tax_region: ['id', 'country_code', 'provider_id'],
} as const;

let shop: StartedShop;

async function read(
    scope: MedusaContainer,
    entity: keyof typeof BASE,
): Promise<unknown[]> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity,
            fields: [...BASE[entity]],
            pagination: { order: { id: 'ASC' } },
        });
    const rows: unknown[] = data;
    return rows;
}

async function readBase(
    scope: MedusaContainer,
): Promise<Record<string, unknown[]>> {
    const names = Object.keys(BASE) as (keyof typeof BASE)[];
    return Object.fromEntries(
        await Promise.all(
            names.map(async (name) => [name, await read(scope, name)] as const),
        ),
    );
}

beforeAll(async () => {
    shop = await startShop();
});

afterAll(async () => {
    await shop.stop();
});

describe('the first set-up of a shop', () => {
    it('sells in euro with VAT in the price, in one region', async () => {
        const bothProviders: unknown = expect.toSatisfy(
            (providers: { id: string }[]) =>
                providers
                    .map(({ id }) => id)
                    .toSorted()
                    .join(',') ===
                [MOLLIE_PROVIDER_ID, 'pp_system_default'].join(','),
        );
        expect(await read(shop.scope, 'region')).toEqual([
            like.objectContaining({
                automatic_taxes: true,
                countries: [like.objectContaining({ iso_2: 'nl' })],
                currency_code: 'eur',
                payment_providers: bothProviders,
            }),
        ]);
        const preferences = await read(shop.scope, 'price_preference');
        expect(preferences).toHaveLength(2);
        for (const preference of preferences) {
            expect(preference).toMatchObject({ is_tax_inclusive: true });
        }
    });

    it('has a low and a high VAT rate without a default', async () => {
        expect(await read(shop.scope, 'tax_region')).toEqual([
            like.objectContaining({
                country_code: 'nl',
                provider_id: 'tp_vat_vat',
            }),
        ]);
        const rates = await read(shop.scope, 'tax_rate');
        expect(rates).toHaveLength(2);
        expect(rates).toEqual(
            like.arrayContaining(
                Object.values(VatClass).map((code) =>
                    like.objectContaining({
                        code,
                        is_default: false,
                        rate: null,
                    }),
                ),
            ),
        );
    });

    it('has one free way of pickup at the one location', async () => {
        const [location] = await shop.scope
            .resolve(Modules.STOCK_LOCATION)
            .listStockLocations({});
        const [profile] = await shop.scope
            .resolve(Modules.FULFILLMENT)
            .listShippingProfiles();
        expect(await read(shop.scope, 'stock_location')).toHaveLength(1);
        expect(await read(shop.scope, 'shipping_profile')).toHaveLength(1);
        expect(await read(shop.scope, 'shipping_option')).toEqual([
            like.objectContaining({
                prices: [
                    like.objectContaining({
                        amount: 0,
                        currency_code: 'eur',
                    }),
                ],
                provider_id: 'manual_manual',
                service_zone: like.objectContaining({
                    fulfillment_set: like.objectContaining({
                        location: like.objectContaining({
                            id: location?.id,
                        }),
                        type: 'pickup',
                    }),
                }),
                shipping_profile_id: profile?.id,
            }),
        ]);
    });

    it('joins the store, the channel, the location and the key', async () => {
        const [channel, ...otherChannels] = await shop.scope
            .resolve(Modules.SALES_CHANNEL)
            .listSalesChannels();
        const [location] = await shop.scope
            .resolve(Modules.STOCK_LOCATION)
            .listStockLocations({});
        const [region] = await shop.scope.resolve(Modules.REGION).listRegions();
        expect(otherChannels).toEqual([]);
        expect(await read(shop.scope, 'sales_channel')).toEqual([
            like.objectContaining({
                stock_locations: [
                    like.objectContaining({ id: location?.id }),
                ],
            }),
        ]);
        expect(await read(shop.scope, 'api_key')).toEqual([
            like.objectContaining({
                sales_channels: [like.objectContaining({ id: channel?.id })],
                type: 'publishable',
            }),
        ]);
        expect(await read(shop.scope, 'store')).toEqual([
            like.objectContaining({
                default_location_id: location?.id,
                default_region_id: region?.id,
                default_sales_channel_id: channel?.id,
                supported_currencies: [
                    like.objectContaining({
                        currency_code: 'eur',
                        is_default: true,
                    }),
                ],
            }),
        ]);
    });

    it('has both hidden products, without a VAT rule', async () => {
        const products = await read(shop.scope, 'product');
        expect(products).toHaveLength(2);
        expect(products).toEqual(
            like.arrayContaining([
                like.objectContaining({
                    handle: HiddenProduct.Choices,
                    variants: [],
                }),
                like.objectContaining({
                    handle: HiddenProduct.Deposit,
                    variants: [
                        like.objectContaining({ manage_inventory: false }),
                    ],
                }),
            ]),
        );
        expect(
            await shop.scope.resolve(Modules.TAX).listTaxRateRules(),
        ).toEqual([]);
    });

    it('changes nothing when it runs again', async () => {
        const before = await readBase(shop.scope);
        await makeShopBase({ container: shop.scope });
        expect(await readBase(shop.scope)).toEqual(before);
    });
});
