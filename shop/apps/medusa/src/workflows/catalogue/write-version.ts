import { isDeepStrictEqual } from 'node:util';

import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    ProductStatus,
} from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';
import { z } from 'zod';

import { CHOICES_MODULE } from '../../modules/choices/index.ts';
import type { ChoicesService } from '../../modules/choices/service.ts';
import { DISH_MODULE } from '../../modules/dish/index.ts';
import type { CatalogueVersion } from '../../modules/dish/models/catalogue-version.ts';
import type { DishService } from '../../modules/dish/service.ts';
import { PACKAGES_MODULE } from '../../modules/packages/index.ts';
import type { PackagesService } from '../../modules/packages/service.ts';
import { readVatClasses } from './require-vat-rate.ts';
import { readSubjects, sendDishChanged } from './subjects.ts';
import type { Subject } from './subjects.ts';
import {
    DishVersion,
    PackageVersion,
    PhotoDetails,
    type ProductContent,
    SHAPE,
    text,
} from './version-shapes.ts';
import { readMedusaPrices } from './write-price-change.ts';

export {
    DishVersion,
    PackageVersion,
    VersionContent,
} from './version-shapes.ts';

export const KEPT_VERSIONS = 50;

const Ids = z
    .array(z.object({ id: z.string() }).nullable())
    .nullish()
    .transform((rows) =>
        (rows ?? []).flatMap((row) => (row ? [row.id] : [])).toSorted(),
    );

const StoredProduct = z.object({
    title: z.string(),
    subtitle: text,
    description: text,
    handle: z.string(),
    status: z.enum(ProductStatus),
    weight: z.coerce.number().nullable(),
    images: z.array(
        z.object({
            url: z.string(),
            rank: z.number(),
            metadata: PhotoDetails.extend({
                photo_id: z.coerce.string().optional(),
            }).nullish(),
        }),
    ),
    categories: Ids,
    tags: Ids,
    dish_terms: Ids,
    variants: z.array(
        z.object({
            id: z.string(),
            sku: text,
            allow_backorder: z.boolean(),
        }),
    ),
});
type StoredProduct = z.infer<typeof StoredProduct>;

const PRODUCT_FIELDS = [
    'title',
    'subtitle',
    'description',
    'handle',
    'status',
    'weight',
    'images.url',
    'images.rank',
    'images.metadata',
    'categories.id',
    'tags.id',
    'dish_terms.id',
    'variants.id',
    'variants.sku',
    'variants.allow_backorder',
];

type VersionRow = InferTypeOf<typeof CatalogueVersion>;

export interface WrittenVersions {
    readonly madeIds: readonly string[];
    readonly removed: readonly Omit<
        VersionRow,
        'created_at' | 'deleted_at' | 'updated_at'
    >[];
}

async function readProduct(
    scope: MedusaContainer,
    productId: string,
): Promise<StoredProduct> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph(
            {
                entity: 'product',
                fields: PRODUCT_FIELDS,
                filters: { id: productId },
            },
            { throwIfKeyNotFound: true },
        );
    return StoredProduct.parse(data[0]);
}

function toProductContent(
    product: StoredProduct,
): z.infer<typeof ProductContent> {
    return {
        title: product.title,
        subtitle: product.subtitle,
        description: product.description,
        handle: product.handle,
        status: product.status,
        photos: product.images
            .toSorted((one, other) => one.rank - other.rank)
            .map(({ metadata, url }) => ({
                ...metadata,
                address: url,
                photo_id: metadata?.photo_id ?? null,
            })),
    };
}

export async function readDishContent(
    scope: MedusaContainer,
    productId: string,
): Promise<DishVersion> {
    const choices = scope.resolve<ChoicesService>(CHOICES_MODULE);
    const [product, [details], groups, ownChoices, vatClasses] =
        await Promise.all([
            readProduct(scope, productId),
            scope
                .resolve<DishService>(DISH_MODULE)
                .listDishDetails({ product_id: productId }),
            choices.listDishChoiceGroups(
                { product_id: productId },
                { order: { position: 'ASC', id: 'ASC' } },
            ),
            choices.listDishChoices(
                { product_id: productId },
                { order: { id: 'ASC' } },
            ),
            readVatClasses(scope, [productId]),
        ]);
    const variantsOfChoices = ownChoices.map(({ variant_id }) => variant_id);
    const variant = product.variants.find(
        ({ id }) => !variantsOfChoices.includes(id),
    );
    const prices = await readMedusaPrices(
        scope,
        variant ? [variant.id] : [],
        new Date(),
    );
    return DishVersion.parse({
        ...toProductContent(product),
        shape: SHAPE,
        subject: VersionSubject.Dish,
        weight: product.weight,
        product_number: variant?.sku ?? null,
        allow_backorder: variant?.allow_backorder ?? false,
        price_cents: variant
            ? (prices.get(variant.id)?.priceCents ?? null)
            : null,
        vat_class: vatClasses.get(productId) ?? null,
        category_ids: product.categories,
        tag_ids: product.tags,
        term_ids: product.dish_terms,
        details: details ?? null,
        choice_groups: groups,
        choices: ownChoices,
    });
}

export async function readPackageContent(
    scope: MedusaContainer,
    productId: string,
): Promise<PackageVersion> {
    const packages = scope.resolve<PackagesService>(PACKAGES_MODULE);
    const [product, [details], items] = await Promise.all([
        readProduct(scope, productId),
        packages.listPackageDetails({ product_id: productId }),
        packages.listPackageItems(
            { package_id: productId },
            { order: { position: 'ASC', id: 'ASC' } },
        ),
    ]);
    return PackageVersion.parse({
        ...toProductContent(product),
        shape: SHAPE,
        subject: VersionSubject.Package,
        details: details ?? null,
        items,
    });
}

async function writeOne(
    scope: MedusaContainer,
    { productId, subject }: Subject,
    person: string | null,
): Promise<WrittenVersions> {
    const dishes = scope.resolve<DishService>(DISH_MODULE);
    const content =
        subject === VersionSubject.Package
            ? await readPackageContent(scope, productId)
            : await readDishContent(scope, productId);
    const kept = await dishes.listCatalogueVersions(
        { product_id: productId },
        { order: { number: 'DESC' } },
    );
    const [last] = kept;
    if (last && isDeepStrictEqual(last.content, content)) {
        return { madeIds: [], removed: [] };
    }
    const made = await dishes.createCatalogueVersions({
        subject,
        product_id: productId,
        number: (last?.number ?? 0) + 1,
        content,
        person,
        saved_at: new Date(),
    });
    const removed = kept
        .slice(KEPT_VERSIONS - 1)
        .map(({ created_at, deleted_at, updated_at, ...row }) => row);
    if (removed.length > 0) {
        try {
            await dishes.deleteCatalogueVersions(removed.map(({ id }) => id));
        } catch (error) {
            await dishes.deleteCatalogueVersions(made.id);
            throw error;
        }
    }
    return { madeIds: [made.id], removed };
}

export async function takeBackVersions(
    scope: MedusaContainer,
    { madeIds, removed }: WrittenVersions,
): Promise<void> {
    const dishes = scope.resolve<DishService>(DISH_MODULE);
    if (madeIds.length > 0) {
        await dishes.deleteCatalogueVersions([...madeIds]);
    }
    if (removed.length > 0) {
        await dishes.createCatalogueVersions([...removed]);
    }
}

export async function keepVersions(
    scope: MedusaContainer,
    productIds: readonly string[],
    person: string | null,
    eventGroupId?: string,
): Promise<WrittenVersions> {
    const subjects = await readSubjects(scope, productIds);
    let written: WrittenVersions = { madeIds: [], removed: [] };
    try {
        for (const subject of subjects) {
            const one = await writeOne(scope, subject, person);
            written = {
                madeIds: [...written.madeIds, ...one.madeIds],
                removed: [...written.removed, ...one.removed],
            };
        }
        await sendDishChanged(scope, subjects, eventGroupId);
    } catch (error) {
        await takeBackVersions(scope, written);
        throw error;
    }
    return written;
}

export const writeVersion = createStep(
    'write-version',
    async (
        {
            person,
            productIds,
        }: { person: string | null; productIds: readonly string[] },
        { container, eventGroupId },
    ) => {
        const written = await keepVersions(
            container,
            productIds,
            person,
            eventGroupId,
        );
        return new StepResponse(written.madeIds, written);
    },
    async (written, { container }) => {
        if (written) {
            await takeBackVersions(container, written);
        }
    },
);
