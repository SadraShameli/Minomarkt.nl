import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { StepResponse } from '@medusajs/framework/workflows-sdk';
import {
    createProductsWorkflow,
    updateProductsWorkflow,
} from '@medusajs/medusa/core-flows';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';
import { z } from 'zod';

import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';
import { PACKAGES_MODULE } from '~/modules/packages/index';
import type { PackagesService } from '~/modules/packages/service';
import { readSubjects } from '~/workflows/catalogue/subjects';
import {
    keepPrices,
    takeBackPrices,
} from '~/workflows/catalogue/write-price-change';
import type { WrittenPrices } from '~/workflows/catalogue/write-price-change';
import {
    keepVersions,
    takeBackVersions,
} from '~/workflows/catalogue/write-version';
import type { WrittenVersions } from '~/workflows/catalogue/write-version';

export const VERSION_FOLLOWS = { shop_version_follows: true } as const;

const VersionFollows = z.object({ shop_version_follows: z.literal(true) });

export function hasVersionLater(additionalData: unknown): boolean {
    return VersionFollows.safeParse(additionalData).success;
}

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

interface MadeDetails {
    readonly dishes: string[];
    readonly packages: string[];
}

interface MadeProducts {
    readonly details: MadeDetails;
    readonly written: Written;
}

function servicesOf(container: MedusaContainer) {
    return {
        dishes: container.resolve<DishService>(DISH_MODULE),
        packages: container.resolve<PackagesService>(PACKAGES_MODULE),
    };
}

async function makeDetails(
    container: MedusaContainer,
    products: ChangedProducts['products'],
): Promise<MadeDetails> {
    const { dishes, packages } = servicesOf(container);
    const subjects = await readSubjects(
        container,
        products.map(({ id }) => id),
    );
    const rowsOf = (wanted: VersionSubject) =>
        subjects
            .filter(({ subject }) => subject === wanted)
            .map(({ productId }) => ({ product_id: productId }));
    const ofDishes = await dishes.createDishDetails(
        rowsOf(VersionSubject.Dish),
    );
    const ofPackages = await packages.createPackageDetails(
        rowsOf(VersionSubject.Package),
    );
    return {
        dishes: ofDishes.map(({ id }) => id),
        packages: ofPackages.map(({ id }) => id),
    };
}

async function removeDetails(
    container: MedusaContainer,
    made: MadeDetails,
): Promise<void> {
    const { dishes, packages } = servicesOf(container);
    await dishes.deleteDishDetails(made.dishes);
    await packages.deletePackageDetails(made.packages);
}

async function writeProducts(
    { additional_data, products }: ChangedProducts,
    { container, eventGroupId }: HookContext,
): Promise<Written> {
    const productIds = products.map(({ id }) => id);
    const { data } = await container
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'variant',
            fields: ['id'],
            filters: { product_id: productIds },
        });
    const variantIds = StoredVariants.parse(data).map(({ id }) => id);
    const versionFollows = hasVersionLater(additional_data);
    const prices = await keepPrices(container, variantIds, eventGroupId, {
        versionFollows,
    });
    if (versionFollows) {
        return { prices, versions: null };
    }
    try {
        const versions = await keepVersions(
            container,
            productIds,
            null,
            eventGroupId,
        );
        return { prices, versions };
    } catch (error) {
        await takeBackPrices(container, prices);
        throw error;
    }
}

async function undoProducts(
    container: MedusaContainer,
    { prices, versions }: Written,
): Promise<void> {
    if (versions) {
        await takeBackVersions(container, versions);
    }
    await takeBackPrices(container, prices);
}

createProductsWorkflow.hooks.productsCreated(
    async (created: ChangedProducts, context: HookContext) => {
        const { container } = context;
        const details = await makeDetails(container, created.products);
        try {
            const written = await writeProducts(created, context);
            return new StepResponse<null, MadeProducts>(null, {
                details,
                written,
            });
        } catch (error) {
            await removeDetails(container, details);
            throw error;
        }
    },
    async (made: MadeProducts | undefined, { container }: HookContext) => {
        if (made) {
            await undoProducts(container, made.written);
            await removeDetails(container, made.details);
        }
    },
);
updateProductsWorkflow.hooks.productsUpdated(
    async (updated: ChangedProducts, context: HookContext) =>
        new StepResponse(null, await writeProducts(updated, context)),
    async (written: Written | undefined, { container }: HookContext) => {
        if (written) {
            await undoProducts(container, written);
        }
    },
);
