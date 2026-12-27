import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules, ProductStatus, toHandle } from '@medusajs/framework/utils';
import type { WorkflowData } from '@medusajs/framework/workflows-sdk';
import {
    createStep,
    StepResponse,
    transform,
} from '@medusajs/framework/workflows-sdk';
import { createProductsWorkflow } from '@medusajs/medusa/core-flows';
import { AddressKind } from '@minomarkt/shared/values/catalogue';

import type { PACKAGE_TYPE } from '~/lib/hidden-products';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';
import { VERSION_FOLLOWS } from '~/workflows/hooks/products';

const ONLY_OPTION = 'Uitvoering';
const ONLY_VALUE = 'Standaard';
const DEFAULT_PROFILE = 'default';

interface NewProduct {
    readonly handle?: string;
    readonly title: string;
    readonly type?: typeof PACKAGE_TYPE;
}

async function freeHandle(
    scope: MedusaContainer,
    wanted: string,
): Promise<string> {
    const [products, localAddresses] = await Promise.all([
        scope
            .resolve(Modules.PRODUCT)
            .listProducts(
                { handle: { $like: `${wanted}%` } },
                { select: ['handle'], take: null },
            ),
        scope.resolve<DishService>(DISH_MODULE).listLocalAddresses({
            address: { $like: `${wanted}%` },
            is_current: true,
            kind: [AddressKind.Dish, AddressKind.Package],
        }),
    ]);
    const handles = new Set([
        ...products.map(({ handle }) => handle),
        ...localAddresses.map(({ address }) => address),
    ]);
    let handle = wanted;
    for (let number = 2; handles.has(handle); number += 1) {
        handle = `${wanted}-${number}`;
    }
    return handle;
}

async function readTypeId(
    scope: MedusaContainer,
    value: string,
): Promise<string> {
    const [type] = await scope
        .resolve(Modules.PRODUCT)
        .listProductTypes({ value }, { select: ['id'], take: 1 });
    if (!type) {
        throw new Error(`The shop has no product type "${value}".`);
    }
    return type.id;
}

const describeProduct = createStep(
    'describe-new-product',
    async ({ handle, title, type }: NewProduct, { container }) => {
        const [[store], [profile]] = await Promise.all([
            container.resolve(Modules.STORE).listStores(),
            container
                .resolve(Modules.FULFILLMENT)
                .listShippingProfiles({ type: DEFAULT_PROFILE }),
        ]);
        const channelId = store?.default_sales_channel_id;
        if (!channelId || !profile) {
            throw new Error('The shop has no sales channel or pickup profile.');
        }
        return new StepResponse({
            handle: await freeHandle(container, handle ?? toHandle(title)),
            options: [{ title: ONLY_OPTION, values: [ONLY_VALUE] }],
            sales_channels: [{ id: channelId }],
            shipping_profile_id: profile.id,
            status: ProductStatus.DRAFT,
            title,
            ...(type !== undefined && {
                type_id: await readTypeId(container, type),
            }),
            variants: [
                {
                    manage_inventory: false,
                    options: { [ONLY_OPTION]: ONLY_VALUE },
                    prices: [],
                    title: ONLY_VALUE,
                },
            ],
        });
    },
);

export function makeProduct(
    input: NewProduct | WorkflowData<NewProduct>,
): WorkflowData<string> {
    const product = describeProduct(input);
    const made = createProductsWorkflow.runAsStep({
        input: transform({ product }, (data) => ({
            additional_data: VERSION_FOLLOWS,
            products: [data.product],
        })),
    });
    return transform({ made }, (data) => {
        const [first] = data.made;
        if (!first) {
            throw new Error('Medusa gave no product back.');
        }
        return first.id;
    });
}
