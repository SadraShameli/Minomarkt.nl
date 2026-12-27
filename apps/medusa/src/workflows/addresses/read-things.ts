import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    ProductStatus,
    toHandle,
} from '@medusajs/framework/utils';
import { MovedKind } from '@minomarkt/shared/shapes/moved-address';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { z } from 'zod';

import { HiddenProduct, PACKAGE_TYPE } from '~/lib/hidden-products';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';

export const ThingSource = {
    Categories: 'categories',
    Products: 'products',
    Tags: 'tags',
    Terms: 'terms',
} as const;

export type ThingSource = (typeof ThingSource)[keyof typeof ThingSource];

export interface Thing {
    readonly address: string;
    readonly folder: string;
    readonly id: string;
    readonly kind: MovedKind;
    readonly reported: string | null;
}

type Ids = readonly string[] | null;
type ReadThings = (scope: MedusaContainer, ids: Ids) => Promise<Thing[]>;

export const TERM_FOLDERS: Readonly<Record<TermKind, string>> = {
    [TermKind.Allergen]: '/allergeen/',
    [TermKind.Diet]: '/dieet/',
    [TermKind.Ingredient]: '/ingredient/',
};

const HIDDEN: readonly string[] = Object.values(HiddenProduct);

const Reported = z
    .object({ reported_address: z.string().nullish() })
    .nullish()
    .transform((metadata) => metadata?.reported_address ?? null);

const StoredProduct = z.object({
    handle: z.string(),
    id: z.string(),
    metadata: Reported,
    type: z.object({ value: z.string() }).nullish(),
});

const StoredCategory = z.object({
    handle: z.string(),
    id: z.string(),
    metadata: Reported,
});

const StoredTag = z.object({
    id: z.string(),
    metadata: Reported,
    value: z.string(),
});

async function readStored<Shape extends z.ZodType>(
    scope: MedusaContainer,
    shape: Shape,
    question: {
        readonly entity: string;
        readonly fields: string[];
        readonly filters?: Readonly<Record<string, unknown>>;
    },
    ids: Ids,
): Promise<z.output<Shape>[]> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            ...question,
            filters: {
                ...question.filters,
                ...(ids === null ? {} : { id: [...ids] }),
            },
        });
    return z.array(shape).parse(data);
}

const readProducts: ReadThings = async (scope, ids) => {
    const products = await readStored(
        scope,
        StoredProduct,
        {
            entity: 'product',
            fields: ['id', 'handle', 'metadata', 'type.value'],
            filters: { status: ProductStatus.PUBLISHED },
        },
        ids,
    );
    return products
        .filter(({ handle }) => !HIDDEN.includes(handle))
        .map(({ handle, id, metadata, type }) => {
            const isPackage = type?.value === PACKAGE_TYPE;
            return {
                address: handle,
                folder: isPackage ? '/pakketten/' : '/gerecht/',
                id,
                kind: isPackage ? MovedKind.Package : MovedKind.Dish,
                reported: metadata,
            };
        });
};

const readCategories: ReadThings = async (scope, ids) => {
    const categories = await readStored(
        scope,
        StoredCategory,
        {
            entity: 'product_category',
            fields: ['id', 'handle', 'metadata'],
            filters: { is_active: true, is_internal: false },
        },
        ids,
    );
    return categories.map(({ handle, id, metadata }) => ({
        address: handle,
        folder: '/categorie/',
        id,
        kind: MovedKind.Category,
        reported: metadata,
    }));
};

const readTags: ReadThings = async (scope, ids) => {
    const tags = await readStored(
        scope,
        StoredTag,
        { entity: 'product_tag', fields: ['id', 'metadata', 'value'] },
        ids,
    );
    return tags.map(({ id, metadata, value }) => ({
        address: toHandle(value),
        folder: '/kenmerk/',
        id,
        kind: MovedKind.Tag,
        reported: metadata,
    }));
};

const readTerms: ReadThings = async (scope, ids) => {
    const terms = await scope
        .resolve<DishService>(DISH_MODULE)
        .listDishTerms(ids === null ? {} : { id: [...ids] });
    return terms.map(({ address, id, kind, reported_address }) => ({
        address,
        folder: TERM_FOLDERS[kind],
        id,
        kind: MovedKind.Term,
        reported: reported_address,
    }));
};

export const READ_THINGS: Readonly<Record<ThingSource, ReadThings>> = {
    [ThingSource.Categories]: readCategories,
    [ThingSource.Products]: readProducts,
    [ThingSource.Tags]: readTags,
    [ThingSource.Terms]: readTerms,
};
