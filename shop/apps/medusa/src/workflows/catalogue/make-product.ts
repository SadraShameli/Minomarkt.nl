import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules, ProductStatus, toHandle } from '@medusajs/framework/utils';
import type { WorkflowData } from '@medusajs/framework/workflows-sdk';
import {
    createStep,
    StepResponse,
    transform,
} from '@medusajs/framework/workflows-sdk';
import { createProductsWorkflow } from '@medusajs/medusa/core-flows';

import { VERSION_FOLLOWS } from '../hooks/products.ts';

const ONLY_OPTION = 'Uitvoering';
const ONLY_VALUE = 'Standaard';
const DEFAULT_PROFILE = 'default';

interface NewProduct {
    readonly handle?: string;
    readonly title: string;
    readonly type_id?: string;
}

export async function freeHandle(
    scope: MedusaContainer,
    wanted: string,
): Promise<string> {
    const taken = await scope
        .resolve(Modules.PRODUCT)
        .listProducts(
            { handle: { $like: `${wanted}%` } },
            { select: ['handle'], take: null },
        );
    const handles = new Set(taken.map(({ handle }) => handle));
    let handle = wanted;
    for (let number = 2; handles.has(handle); number += 1) {
        handle = `${wanted}-${number}`;
    }
    return handle;
}

const describeProduct = createStep(
    'describe-new-product',
    async ({ handle, title, type_id }: NewProduct, { container }) => {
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
            ...(type_id !== undefined && { type_id }),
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

const giveGoogleNumber = createStep(
    'give-google-number',
    async ({ productId }: { productId: string }, { container }) => {
        await container
            .resolve(Modules.PRODUCT)
            .updateProducts(productId, { metadata: { google_id: productId } });
        return new StepResponse(productId);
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
    return giveGoogleNumber(
        transform({ made }, (data) => {
            const [first] = data.made;
            if (!first) {
                throw new Error('Medusa gave no product back.');
            }
            return { productId: first.id };
        }),
    );
}
