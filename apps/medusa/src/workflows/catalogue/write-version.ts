import { isDeepStrictEqual } from 'node:util';

import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    ProductStatus,
} from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import { CHOICES_MODULE } from '~/modules/choices/index';
import type { ChoicesService } from '~/modules/choices/service';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';
import { PACKAGES_MODULE } from '~/modules/packages/index';
import type { PackagesService } from '~/modules/packages/service';

import { readVatClasses } from './read-vat-classes';
import { readSubjects, sendDishChanged } from './subjects';
import type { Subject } from './subjects';
import {
    DishContent,
    PackageContent,
    PhotoDetails,
    type ProductContent,
    SHAPE,
    text,
} from './version-shapes';
import { readMedusaPrices } from './write-price-change';

export {
    DishContent,
    DishVersion,
    PackageContent,
    PackageVersion,
    VersionContent,
} from './version-shapes';

const Ids = z
    .array(z.object({ id: z.string() }).nullable())
    .nullish()
    .transform((rows) =>
        (rows ?? []).flatMap((row) => (row ? [row.id] : [])).toSorted(),
    );

const StoredProduct = z.object({
    id: z.string(),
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
    'id',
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

export interface WrittenVersions {
    readonly madeIds: readonly string[];
}

async function readProducts(
    scope: MedusaContainer,
    productIds: readonly string[],
): Promise<StoredProduct[]> {
    const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph(
        {
            entity: 'product',
            fields: PRODUCT_FIELDS,
            filters: { id: [...productIds] },
        },
        { throwIfKeyNotFound: true },
    );
    return z.array(StoredProduct).parse(data);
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

export async function readDishContents(
    scope: MedusaContainer,
    productIds: readonly string[],
): Promise<ReadonlyMap<string, DishContent>> {
    if (productIds.length === 0) {
        return new Map();
    }
    const service = scope.resolve<ChoicesService>(CHOICES_MODULE);
    const ofProducts = { product_id: [...productIds] };
    const [products, allDetails, allGroups, allChoices, vatClasses] =
        await Promise.all([
            readProducts(scope, productIds),
            scope.resolve<DishService>(DISH_MODULE).listDishDetails(ofProducts),
            service.listDishChoiceGroups(ofProducts, {
                order: { position: 'ASC', id: 'ASC' },
            }),
            service.listDishChoices(ofProducts, { order: { id: 'ASC' } }),
            readVatClasses(scope, productIds),
        ]);
    const details = new Map(allDetails.map((row) => [row.product_id, row]));
    const groups = Map.groupBy(allGroups, ({ product_id }) => product_id);
    const choices = Map.groupBy(allChoices, ({ product_id }) => product_id);
    const variants = new Map(
        products.map((product) => {
            const ofChoices = new Set(
                choices.get(product.id)?.map(({ variant_id }) => variant_id),
            );
            return [
                product.id,
                product.variants.find(({ id }) => !ofChoices.has(id)),
            ];
        }),
    );
    const prices = await readMedusaPrices(
        scope,
        [...variants.values()].flatMap((variant) => variant?.id ?? []),
        new Date(),
    );
    return new Map(
        products.map((product) => {
            const { id } = product;
            const variant = variants.get(id);
            return [
                id,
                DishContent.parse({
                    ...toProductContent(product),
                    shape: SHAPE,
                    subject: VersionSubject.Dish,
                    weight: product.weight,
                    product_number: variant?.sku ?? null,
                    allow_backorder: variant?.allow_backorder ?? false,
                    price_cents: variant
                        ? (prices.get(variant.id)?.priceCents ?? null)
                        : null,
                    vat_class: vatClasses.get(id) ?? null,
                    category_ids: product.categories,
                    tag_ids: product.tags,
                    term_ids: product.dish_terms,
                    details: details.get(id),
                    choice_groups: groups.get(id) ?? [],
                    choices: choices.get(id) ?? [],
                }),
            ];
        }),
    );
}

export async function readDishContent(
    scope: MedusaContainer,
    productId: string,
): Promise<DishContent> {
    const contents = await readDishContents(scope, [productId]);
    return contents.get(productId) ?? throwProblem(ProblemCode.NotFound, {});
}

export async function readPackageContent(
    scope: MedusaContainer,
    productId: string,
): Promise<PackageContent> {
    const packages = scope.resolve<PackagesService>(PACKAGES_MODULE);
    const [[product], [details], items] = await Promise.all([
        readProducts(scope, [productId]),
        packages.listPackageDetails({ product_id: productId }),
        packages.listPackageItems(
            { package_id: productId },
            { order: { position: 'ASC', id: 'ASC' } },
        ),
    ]);
    if (!product) {
        throwProblem(ProblemCode.NotFound, {});
    }
    return PackageContent.parse({
        ...toProductContent(product),
        shape: SHAPE,
        subject: VersionSubject.Package,
        details,
        items,
    });
}

async function writeOne(
    scope: MedusaContainer,
    { productId, subject }: Subject,
    person: string | null,
): Promise<string | null> {
    const dishes = scope.resolve<DishService>(DISH_MODULE);
    const [content, [last]] = await Promise.all([
        subject === VersionSubject.Package
            ? readPackageContent(scope, productId)
            : readDishContent(scope, productId),
        dishes.listCatalogueVersions(
            { product_id: productId },
            { order: { number: 'DESC' }, take: 1 },
        ),
    ]);
    if (last && isDeepStrictEqual(last.content, content)) {
        return null;
    }
    const { id } = await dishes.createCatalogueVersions({
        subject,
        product_id: productId,
        number: (last?.number ?? 0) + 1,
        content,
        person,
        saved_at: new Date(),
    });
    return id;
}

export async function takeBackVersions(
    scope: MedusaContainer,
    { madeIds }: WrittenVersions,
): Promise<void> {
    if (madeIds.length > 0) {
        await scope
            .resolve<DishService>(DISH_MODULE)
            .deleteCatalogueVersions([...madeIds]);
    }
}

export async function keepVersions(
    scope: MedusaContainer,
    productIds: readonly string[],
    person: string | null,
    eventGroupId?: string,
): Promise<WrittenVersions> {
    const subjects = await readSubjects(scope, productIds);
    const madeIds: string[] = [];
    try {
        for (const subject of subjects) {
            const madeId = await writeOne(scope, subject, person);
            if (madeId !== null) {
                madeIds.push(madeId);
            }
        }
        await sendDishChanged(scope, subjects, eventGroupId);
    } catch (error) {
        await takeBackVersions(scope, { madeIds });
        throw error;
    }
    return { madeIds };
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
