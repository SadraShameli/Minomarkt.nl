import type { MedusaContainer } from '@medusajs/framework/types';
import { ProductStatus } from '@medusajs/framework/utils';
import type { WorkflowData } from '@medusajs/framework/workflows-sdk';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';

import { PACKAGES_MODULE } from '~/modules/packages/index';
import type { PackagesService } from '~/modules/packages/service';

import { requirePublishablePackage } from './may-publish.ts';
import {
    planProduct,
    type ProductPlan,
    publishMoment,
    writeProduct,
} from './product-fields.ts';
import { changedFields } from './read-version.ts';
import type { PackageContent } from './write-version.ts';

type PackageDetailsContent = PackageContent['details'];

export interface PackagePlan {
    readonly details: PackageDetailsContent;
    readonly fields: readonly string[];
    readonly items: PackageContent['items'];
    readonly product: ProductPlan;
}

export async function planPackage(
    scope: MedusaContainer,
    productId: string,
    before: PackageContent,
    after: PackageContent,
): Promise<PackagePlan> {
    if (after.status === ProductStatus.PUBLISHED) {
        await requirePublishablePackage(
            scope,
            after.items.map(({ product_id }) => product_id),
        );
    }
    const details = {
        ...after.details,
        publish_at: publishMoment(after.status, after.details.publish_at),
    };
    const { description, handle, photos, status, subtitle, title } = after;
    const product = await planProduct(scope, productId, before, {
        description,
        handle,
        photos,
        status,
        subtitle,
        title,
    });
    return {
        details,
        fields: changedFields(before, { ...after, details }),
        items: after.items,
        product,
    };
}

async function putItems(
    packages: PackagesService,
    packageId: string,
    items: PackageContent['items'],
): Promise<void> {
    const stored = await packages.listPackageItems(
        { package_id: packageId },
        { order: { position: 'ASC', id: 'ASC' } },
    );
    const taken = new Set<string>();
    const kept = items.flatMap((item) => {
        const found = stored.find(
            ({ id, product_id }) =>
                product_id === item.product_id && !taken.has(id),
        );
        if (!found) {
            return [];
        }
        taken.add(found.id);
        return [{ found, item }];
    });
    await packages.deletePackageItems(
        stored.filter(({ id }) => !taken.has(id)).map(({ id }) => id),
    );
    await packages.updatePackageItems(
        kept.map(({ found, item }) => ({
            amount: item.amount,
            id: found.id,
            position: item.position,
        })),
    );
    await packages.createPackageItems(
        items
            .filter((item) => !kept.some((one) => one.item === item))
            .map((item) => ({ ...item, package_id: packageId })),
    );
}

const writePackageDetails = createStep(
    'write-package-details',
    async (
        {
            details,
            productId,
        }: { details: PackageDetailsContent; productId: string },
        { container },
    ) => {
        const packages = container.resolve<PackagesService>(PACKAGES_MODULE);
        const [stored] = await packages.listPackageDetails({
            product_id: productId,
        });
        if (!stored) {
            throw new Error('The details of this package are gone.');
        }
        const { created_at, deleted_at, updated_at, ...previous } = stored;
        await packages.updatePackageDetails({
            ...details,
            id: stored.id,
            publish_at:
                details.publish_at === null
                    ? null
                    : new Date(details.publish_at),
        });
        return new StepResponse(null, previous);
    },
    async (previous, { container }) => {
        if (previous) {
            await container
                .resolve<PackagesService>(PACKAGES_MODULE)
                .updatePackageDetails(previous);
        }
    },
);

const writePackageItems = createStep(
    'write-package-items',
    async (
        {
            items,
            productId,
        }: { items: PackageContent['items']; productId: string },
        { container },
    ) => {
        const packages = container.resolve<PackagesService>(PACKAGES_MODULE);
        const stored = await packages.listPackageItems(
            { package_id: productId },
            { order: { position: 'ASC', id: 'ASC' } },
        );
        const previous = stored.map(({ amount, position, product_id }) => ({
            amount,
            position,
            product_id,
        }));
        try {
            await putItems(packages, productId, items);
        } catch (error) {
            await putItems(packages, productId, previous);
            throw error;
        }
        return new StepResponse(null, { items: previous, productId });
    },
    async (previous, { container }) => {
        if (previous) {
            await putItems(
                container.resolve<PackagesService>(PACKAGES_MODULE),
                previous.productId,
                previous.items,
            );
        }
    },
);

export function writePackage(
    plan: PackagePlan | WorkflowData<PackagePlan>,
): void {
    writeProduct(plan.product);
    writePackageDetails({
        details: plan.details,
        productId: plan.product.productId,
    });
    writePackageItems({
        items: plan.items,
        productId: plan.product.productId,
    });
}
