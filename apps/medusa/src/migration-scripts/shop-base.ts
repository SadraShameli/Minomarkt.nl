import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
    ProductStatus,
} from '@medusajs/framework/utils';
import {
    createDefaultsWorkflow,
    createLinksWorkflow,
    createLocationFulfillmentSetWorkflow,
    createProductsWorkflow,
    createProductTypesWorkflow,
    createRegionsWorkflow,
    createServiceZonesWorkflow,
    createShippingOptionsWorkflow,
    createShippingProfilesWorkflow,
    createStockLocationsWorkflow,
    createTaxRatesWorkflow,
    createTaxRegionsWorkflow,
    linkSalesChannelsToStockLocationWorkflow,
    updateSalesChannelsWorkflow,
    updateStoresWorkflow,
} from '@medusajs/medusa/core-flows';
import { VatClass } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readEnvironment } from '../environment.ts';
import { HiddenProduct, PACKAGE_TYPE } from '../lib/hidden-products.ts';
import { MOLLIE_PROVIDER_ID } from '../modules/mollie/index.ts';
import { readSettings } from '../modules/system/settings/read.ts';

const COUNTRY = 'nl';
const CURRENCY = 'eur';
const SHOP_NAME = 'Minomarkt';
const PICKUP_NAME = 'Afhalen';
const CASH_PROVIDER_ID = 'pp_system_default';
const VAT_PROVIDER_ID = 'tp_vat_vat';
const PICKUP_PROVIDER_ID = 'manual_manual';

const VAT_NAMES = {
    [VatClass.Low]: 'Laag tarief',
    [VatClass.High]: 'Hoog tarief',
} as const satisfies Record<VatClass, string>;

const StoreWithChannel = z.object({
    id: z.string(),
    default_sales_channel_id: z.string(),
});

interface Made {
    readonly id: string;
}

async function findOrMake(
    found: readonly Made[],
    make: () => Promise<{ result: readonly Made[] }>,
): Promise<string> {
    const [record] = found.length > 0 ? found : (await make()).result;
    if (!record) {
        throw new Error('Medusa gave no record back.');
    }
    return record.id;
}

async function makeRegion(container: MedusaContainer): Promise<string> {
    const { data } = await container
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'region',
            fields: ['id'],
            filters: { countries: { iso_2: COUNTRY } },
        });
    return findOrMake(data, () =>
        createRegionsWorkflow(container).run({
            input: {
                regions: [
                    {
                        name: 'Nederland',
                        currency_code: CURRENCY,
                        countries: [COUNTRY],
                        automatic_taxes: true,
                        is_tax_inclusive: true,
                        payment_providers: [
                            CASH_PROVIDER_ID,
                            MOLLIE_PROVIDER_ID,
                        ],
                    },
                ],
            },
        }),
    );
}

async function makeVat(container: MedusaContainer): Promise<void> {
    const taxes = container.resolve(Modules.TAX);
    const regionId = await findOrMake(
        await taxes.listTaxRegions({ country_code: COUNTRY }),
        () =>
            createTaxRegionsWorkflow(container).run({
                input: [
                    { country_code: COUNTRY, provider_id: VAT_PROVIDER_ID },
                ],
            }),
    );
    for (const code of Object.values(VatClass)) {
        await findOrMake(
            await taxes.listTaxRates({ tax_region_id: regionId, code }),
            () =>
                createTaxRatesWorkflow(container).run({
                    input: [
                        {
                            tax_region_id: regionId,
                            code,
                            name: VAT_NAMES[code],
                            is_default: false,
                        },
                    ],
                }),
        );
    }
}

async function makeLocation(
    container: MedusaContainer,
    salesChannelId: string,
): Promise<string> {
    const { address } = await readSettings(SettingGroup.Company);
    const locationId = await findOrMake(
        await container
            .resolve(Modules.STOCK_LOCATION)
            .listStockLocations({ name: SHOP_NAME }),
        () =>
            createStockLocationsWorkflow(container).run({
                input: {
                    locations: [
                        {
                            name: SHOP_NAME,
                            address: {
                                address_1: address.street,
                                postal_code: address.postcode,
                                city: address.city,
                                country_code: COUNTRY,
                            },
                        },
                    ],
                },
            }),
    );
    await linkSalesChannelsToStockLocationWorkflow(container).run({
        input: { id: locationId, add: [salesChannelId] },
    });
    await createLinksWorkflow(container).run({
        input: [
            {
                [Modules.STOCK_LOCATION]: { stock_location_id: locationId },
                [Modules.FULFILLMENT]: {
                    fulfillment_provider_id: PICKUP_PROVIDER_ID,
                },
            },
        ],
    });
    return locationId;
}

async function makePickup(
    container: MedusaContainer,
    locationId: string,
): Promise<string> {
    const fulfillment = container.resolve(Modules.FULFILLMENT);
    const findSets = (): Promise<readonly Made[]> =>
        fulfillment.listFulfillmentSets({ name: PICKUP_NAME });
    const setId = await findOrMake(await findSets(), async () => {
        await createLocationFulfillmentSetWorkflow(container).run({
            input: {
                location_id: locationId,
                fulfillment_set_data: { name: PICKUP_NAME, type: 'pickup' },
            },
        });
        return { result: await findSets() };
    });
    const zoneId = await findOrMake(
        await fulfillment.listServiceZones({
            fulfillment_set: { id: setId },
        }),
        () =>
            createServiceZonesWorkflow(container).run({
                input: {
                    data: [
                        {
                            name: PICKUP_NAME,
                            fulfillment_set_id: setId,
                            geo_zones: [
                                { type: 'country', country_code: COUNTRY },
                            ],
                        },
                    ],
                },
            }),
    );
    const profileId = await findOrMake(
        await fulfillment.listShippingProfiles({ type: 'default' }),
        () =>
            createShippingProfilesWorkflow(container).run({
                input: { data: [{ name: PICKUP_NAME, type: 'default' }] },
            }),
    );
    await findOrMake(
        await fulfillment.listShippingOptions({
            service_zone: { id: zoneId },
        }),
        () =>
            createShippingOptionsWorkflow(container).run({
                input: [
                    {
                        name: PICKUP_NAME,
                        price_type: 'flat',
                        prices: [{ currency_code: CURRENCY, amount: 0 }],
                        provider_id: PICKUP_PROVIDER_ID,
                        service_zone_id: zoneId,
                        shipping_profile_id: profileId,
                        type: {
                            label: PICKUP_NAME,
                            description: 'Zelf afhalen in de winkel',
                            code: 'afhalen',
                        },
                        rules: [
                            {
                                attribute: 'enabled_in_store',
                                operator: 'eq',
                                value: 'true',
                            },
                            {
                                attribute: 'is_return',
                                operator: 'eq',
                                value: 'false',
                            },
                        ],
                    },
                ],
            }),
    );
    return profileId;
}

async function makePackageType(container: MedusaContainer): Promise<void> {
    await findOrMake(
        await container
            .resolve(Modules.PRODUCT)
            .listProductTypes({ value: PACKAGE_TYPE }),
        () =>
            createProductTypesWorkflow(container).run({
                input: { product_types: [{ value: PACKAGE_TYPE }] },
            }),
    );
}

async function makeHiddenProducts(
    container: MedusaContainer,
    profileId: string,
): Promise<void> {
    const products = container.resolve(Modules.PRODUCT);
    const hidden = [
        {
            title: 'Keuzes',
            handle: HiddenProduct.Choices,
            options: [{ title: 'Keuze', values: [] }],
        },
        {
            title: 'Statiegeld',
            handle: HiddenProduct.Deposit,
            options: [{ title: 'Soort', values: ['Statiegeld'] }],
            variants: [
                {
                    title: 'Statiegeld',
                    options: { Soort: 'Statiegeld' },
                    manage_inventory: false,
                    prices: [],
                },
            ],
        },
    ];
    for (const product of hidden) {
        await findOrMake(
            await products.listProducts({ handle: product.handle }),
            () =>
                createProductsWorkflow(container).run({
                    input: {
                        products: [
                            {
                                ...product,
                                status: ProductStatus.PUBLISHED,
                                shipping_profile_id: profileId,
                            },
                        ],
                    },
                }),
        );
    }
}

async function givePublishableKey(container: MedusaContainer): Promise<void> {
    const { MEDUSA_PUBLISHABLE_KEY: key } = readEnvironment();
    if (key !== undefined) {
        await container
            .resolve(ContainerRegistrationKeys.PG_CONNECTION)
            .raw(
                `update "api_key" set "token" = ?, "redacted" = ? where "type" = 'publishable'`,
                [key, `${key.slice(0, 6)}***${key.slice(-3)}`],
            );
    }
}

export default async function makeShopBase({
    container,
}: {
    container: MedusaContainer;
}): Promise<void> {
    await createDefaultsWorkflow(container).run();
    await givePublishableKey(container);
    const [found] = await container.resolve(Modules.STORE).listStores();
    const store = StoreWithChannel.parse(found);
    await updateSalesChannelsWorkflow(container).run({
        input: {
            selector: { id: store.default_sales_channel_id },
            update: { description: 'Site en winkel', name: SHOP_NAME },
        },
    });
    const regionId = await makeRegion(container);
    await makeVat(container);
    const locationId = await makeLocation(
        container,
        store.default_sales_channel_id,
    );
    const profileId = await makePickup(container, locationId);
    await makePackageType(container);
    await makeHiddenProducts(container, profileId);
    await updateStoresWorkflow(container).run({
        input: {
            selector: { id: store.id },
            update: {
                name: SHOP_NAME,
                supported_currencies: [
                    {
                        currency_code: CURRENCY,
                        is_default: true,
                        is_tax_inclusive: true,
                    },
                ],
                default_region_id: regionId,
                default_location_id: locationId,
            },
        },
    });
}
