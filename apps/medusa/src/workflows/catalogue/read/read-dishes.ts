import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    ProductStatus,
} from '@medusajs/framework/utils';
import type { NamedPerson } from '@minomarkt/shared/shapes/staff';
import { z } from 'zod';

import { HiddenProduct, PACKAGE_TYPE } from '~/lib/hidden-products';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';
import { readDishVariantId } from '~/workflows/catalogue/dish-variant';
import { readLastVersionId } from '~/workflows/catalogue/read-version';
import {
    type DishStock,
    readDishStock,
} from '~/workflows/catalogue/set-dish-stock';
import {
    type DishVersion,
    readDishContent,
} from '~/workflows/catalogue/write-version';
import { readPeople } from '~/workflows/settings/read/owner-settings';

import { type DishChoicesForOwner, readDishChoices } from './read-dish-choices';

const HIDDEN: readonly string[] = Object.values(HiddenProduct);

const ListedProduct = z.object({
    dish_details: z
        .object({ hidden: z.boolean(), position: z.number() })
        .nullish(),
    handle: z.string(),
    id: z.string(),
    status: z.enum(ProductStatus),
    thumbnail: z.string().nullable(),
    title: z.string(),
    type: z.object({ value: z.string() }).nullish(),
});

export interface ListedDish {
    readonly address: string;
    readonly id: string;
    readonly isHidden: boolean;
    readonly name: string;
    readonly photoAddress: string | null;
    readonly position: number;
    readonly status: ProductStatus;
}

export interface DishForStaff {
    readonly checkedBy: NamedPerson | null;
    readonly choices: DishChoicesForOwner;
    readonly dish: DishVersion;
    readonly googleId: string;
    readonly id: string;
    readonly isAvailable: boolean;
    readonly offUntil: string | null;
    readonly stock: DishStock;
    readonly version: string | null;
}

const GoogleId = z
    .object({ google_id: z.coerce.string().optional() })
    .nullish();

const ProductsWithGoogleId = z.array(z.object({ metadata: GoogleId }));

export async function readDishList(
    scope: MedusaContainer,
): Promise<ListedDish[]> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'product',
            fields: [
                'id',
                'handle',
                'title',
                'status',
                'thumbnail',
                'type.value',
                'dish_details.hidden',
                'dish_details.position',
            ],
        });
    return z
        .array(ListedProduct)
        .parse(data)
        .filter(
            ({ handle, type }) =>
                type?.value !== PACKAGE_TYPE && !HIDDEN.includes(handle),
        )
        .map(({ dish_details, handle, id, status, thumbnail, title }) => ({
            address: handle,
            id,
            isHidden: dish_details?.hidden ?? false,
            name: title,
            photoAddress: thumbnail,
            position: dish_details?.position ?? 0,
            status,
        }))
        .toSorted(
            (one, other) =>
                one.position - other.position ||
                one.name.localeCompare(other.name, 'nl'),
        );
}

export async function readDishForStaff(
    scope: MedusaContainer,
    id: string,
): Promise<DishForStaff> {
    const [version, variantId] = await Promise.all([
        readLastVersionId(scope, id),
        readDishVariantId(scope, id),
    ]);
    const [dish, choices, stock, [details], { data }] = await Promise.all([
        readDishContent(scope, id),
        readDishChoices(scope, id),
        readDishStock(scope, variantId),
        scope
            .resolve<DishService>(DISH_MODULE)
            .listDishDetails({ product_id: id }),
        scope.resolve(ContainerRegistrationKeys.QUERY).graph({
            entity: 'product',
            fields: ['metadata'],
            filters: { id },
        }),
    ]);
    const checkedBy = details?.allergens_checked_by ?? null;
    const people = await readPeople(scope, [checkedBy]);
    const [product] = ProductsWithGoogleId.parse(data);
    return {
        checkedBy: people.get(checkedBy ?? '') ?? null,
        choices,
        dish,
        googleId: product?.metadata?.google_id ?? id,
        id,
        isAvailable: details?.available ?? true,
        offUntil: details?.off_until
            ? new Date(details.off_until).toISOString()
            : null,
        stock,
        version,
    };
}
