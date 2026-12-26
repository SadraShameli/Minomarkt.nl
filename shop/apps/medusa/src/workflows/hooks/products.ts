import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { StepResponse } from '@medusajs/framework/workflows-sdk';
import {
    createProductsWorkflow,
    updateProductsWorkflow,
} from '@medusajs/medusa/core-flows';
import { z } from 'zod';

import {
    keepPrices,
    takeBackPrices,
} from '../catalogue/write-price-change.ts';
import type { WrittenPrices } from '../catalogue/write-price-change.ts';
import {
    keepVersions,
    takeBackVersions,
} from '../catalogue/write-version.ts';
import type { WrittenVersions } from '../catalogue/write-version.ts';

export const VERSION_FOLLOWS = { shop_version_follows: true } as const;

const VersionFollows = z.object({ shop_version_follows: z.literal(true) });

const StoredVariants = z.array(z.object({ id: z.string() }));

interface ChangedProducts {
    readonly additional_data?: unknown;
    readonly products: readonly { readonly id: string }[];
}

interface HookContext {
    readonly container: MedusaContainer;
    readonly eventGroupId?: string;
}

interface Written {
    readonly prices: WrittenPrices;
    readonly versions: WrittenVersions | null;
}

async function writeProducts(
    { additional_data, products }: ChangedProducts,
    { container, eventGroupId }: HookContext,
): Promise<StepResponse<null, Written>> {
    const productIds = products.map(({ id }) => id);
    const { data } = await container
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'variant',
            fields: ['id'],
            filters: { product_id: productIds },
        });
    const variantIds = StoredVariants.parse(data).map(({ id }) => id);
    const prices = await keepPrices(container, variantIds, eventGroupId);
    if (VersionFollows.safeParse(additional_data).success) {
        return new StepResponse(null, { prices, versions: null });
    }
    try {
        const versions = await keepVersions(
            container,
            productIds,
            null,
            eventGroupId,
        );
        return new StepResponse(null, { prices, versions });
    } catch (error) {
        await takeBackPrices(container, prices);
        throw error;
    }
}

async function undoProducts(
    written: Written | undefined,
    { container }: HookContext,
): Promise<void> {
    if (!written) {
        return;
    }
    if (written.versions) {
        await takeBackVersions(container, written.versions);
    }
    await takeBackPrices(container, written.prices);
}

createProductsWorkflow.hooks.productsCreated(writeProducts, undoProducts);
updateProductsWorkflow.hooks.productsUpdated(writeProducts, undoProducts);
