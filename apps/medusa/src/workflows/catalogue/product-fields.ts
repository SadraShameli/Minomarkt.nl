import { isDeepStrictEqual } from 'node:util';

import type { MedusaContainer, ProductTypes } from '@medusajs/framework/types';
import { Modules, ProductStatus } from '@medusajs/framework/utils';
import type { WorkflowData } from '@medusajs/framework/workflows-sdk';
import { transform, when } from '@medusajs/framework/workflows-sdk';
import { updateProductsWorkflow } from '@medusajs/medusa/core-flows';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { AddressKind } from '@minomarkt/shared/values/catalogue';

import { throwProblem } from '~/lib/problem';
import { VERSION_FOLLOWS } from '~/workflows/hooks/products';

import { isLocalAddressTaken } from './read/read-local-addresses';
import type { DishVersion } from './write-version';

type Shown = Pick<
    DishVersion,
    'description' | 'handle' | 'photos' | 'status' | 'subtitle' | 'title'
>;

export type WantedProduct = Shown &
    Partial<Pick<DishVersion, 'category_ids' | 'tag_ids' | 'weight'>>;

export interface ProductPlan {
    readonly productId: string;
    readonly update: ProductTypes.UpdateProductDTO | null;
}

export function publishMoment(
    status: ProductStatus,
    moment: string | null,
): string | null {
    return status === ProductStatus.PUBLISHED ? null : moment;
}

export function onlyLater(moment: string | null): string | null {
    return moment !== null && new Date(moment) > new Date() ? moment : null;
}

export function refuseField(field: string): never {
    return throwProblem(ProblemCode.DetailsMissing, {
        fields: [{ fault: DetailFault.Invalid, field }],
    });
}

export async function requireFreeHandle(
    scope: MedusaContainer,
    productId: string,
    handle: string,
): Promise<void> {
    const [other] = await scope
        .resolve(Modules.PRODUCT)
        .listProducts(
            { handle, id: { $ne: productId } },
            { select: ['id'], take: 1 },
        );
    if (
        other ||
        (await isLocalAddressTaken(
            scope,
            [AddressKind.Dish, AddressKind.Package],
            handle,
            productId,
        ))
    ) {
        refuseField('handle');
    }
}

function toImages(photos: DishVersion['photos']) {
    return photos.map(({ address, ...metadata }) => ({
        metadata,
        url: address,
    }));
}

function idsOf(ids: readonly string[]): { id: string }[] {
    return ids.map((id) => ({ id }));
}

export async function planProduct(
    scope: MedusaContainer,
    productId: string,
    before: WantedProduct,
    after: WantedProduct,
): Promise<ProductPlan> {
    if (after.handle !== before.handle) {
        await requireFreeHandle(scope, productId, after.handle);
    }
    const {
        category_ids: categoryIds,
        photos,
        tag_ids: tagIds,
        ...plain
    } = after;
    const changed = Object.entries(plain).filter(
        ([field, value]) =>
            !isDeepStrictEqual(value, Reflect.get(before, field)),
    );
    const update = {
        ...Object.fromEntries(changed),
        ...(categoryIds && !isDeepStrictEqual(categoryIds, before.category_ids)
            ? { categories: idsOf(categoryIds) }
            : {}),
        ...(tagIds && !isDeepStrictEqual(tagIds, before.tag_ids)
            ? { tags: idsOf(tagIds) }
            : {}),
        ...(isDeepStrictEqual(photos, before.photos)
            ? {}
            : {
                  images: toImages(photos),
                  thumbnail: photos[0]?.address ?? null,
              }),
    };
    return {
        productId,
        update: Object.keys(update).length === 0 ? null : update,
    };
}

export function writeProduct(
    plan: ProductPlan | WorkflowData<ProductPlan>,
): void {
    when('product-changed', { plan }, (data) => data.plan.update !== null).then(
        () => {
            updateProductsWorkflow.runAsStep({
                input: transform({ plan }, (data) => ({
                    additional_data: VERSION_FOLLOWS,
                    selector: { id: data.plan.productId },
                    update: data.plan.update ?? {},
                })),
            });
        },
    );
}
