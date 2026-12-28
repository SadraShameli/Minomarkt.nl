import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    ProductStatus,
} from '@medusajs/framework/utils';
import { packageSaving } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import type { PackagePrice } from '@minomarkt/shared/shapes/catalogue';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';
import { z } from 'zod';

import { PACKAGE_TYPE } from '~/lib/hidden-products';
import { throwProblem } from '~/lib/problem';
import {
    readDishVariantIds,
    requireSubject,
} from '~/workflows/catalogue/dish-variant';
import { readLastVersionId } from '~/workflows/catalogue/read-version';
import { PackageInput } from '~/workflows/catalogue/schemas';
import { readMedusaPrices } from '~/workflows/catalogue/write-price-change';
import {
    type PackageVersion,
    readPackageContent,
} from '~/workflows/catalogue/write-version';
import { offerNow } from '~/workflows/menu/dish-price';
import { toPackagePrice } from '~/workflows/menu/read-catalogue';

const ListedProduct = z.object({
    handle: z.string(),
    id: z.string(),
    package_details: z.object({ position: z.number() }).nullish(),
    status: z.enum(ProductStatus),
    thumbnail: z.string().nullable(),
    title: z.string(),
    type: z.object({ value: z.string() }).nullish(),
});

export interface ListedPackage {
    readonly address: string;
    readonly id: string;
    readonly name: string;
    readonly photoAddress: string | null;
    readonly position: number;
    readonly status: ProductStatus;
}

export interface PackageForStaff {
    readonly id: string;
    readonly package: PackageVersion;
    readonly price: PackagePrice;
    readonly version: string | null;
}

export const PackagePriceQuestion = PackageInput.pick({
    items: true,
    price: true,
});
export type PackagePriceQuestion = z.infer<typeof PackagePriceQuestion>;

export interface CalculatedPackage {
    readonly dishesCents: Cents | null;
    readonly priceCents: Cents | null;
    readonly savingCents: Cents;
}

export async function readPackageList(
    scope: MedusaContainer,
): Promise<ListedPackage[]> {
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
                'package_details.position',
            ],
        });
    return z
        .array(ListedProduct)
        .parse(data)
        .filter(({ type }) => type?.value === PACKAGE_TYPE)
        .map(({ handle, id, package_details, status, thumbnail, title }) => ({
            address: handle,
            id,
            name: title,
            photoAddress: thumbnail,
            position: package_details?.position ?? 0,
            status,
        }))
        .toSorted(
            (one, other) =>
                one.position - other.position ||
                one.name.localeCompare(other.name, 'nl'),
        );
}

export async function readPackageForStaff(
    scope: MedusaContainer,
    id: string,
): Promise<PackageForStaff> {
    const [version] = await Promise.all([
        readLastVersionId(scope, id),
        requireSubject(scope, id, VersionSubject.Package),
    ]);
    const content = await readPackageContent(scope, id);
    return {
        id,
        package: content,
        price: toPackagePrice(
            content.details.price_rule,
            content.details.value,
        ),
        version,
    };
}

async function readDishCents(
    scope: MedusaContainer,
    dishIds: readonly string[],
): Promise<ReadonlyMap<string, Cents>> {
    const variantIds = await readDishVariantIds(scope, dishIds);
    if (dishIds.some((dishId) => !variantIds.has(dishId))) {
        throwProblem(ProblemCode.NotFound, {});
    }
    const now = new Date();
    const prices = await readMedusaPrices(scope, [...variantIds.values()], now);
    return new Map(
        [...variantIds].flatMap(([dishId, variantId]): [string, Cents][] => {
            const price = prices.get(variantId);
            return price
                ? [
                      [
                          dishId,
                          offerNow(price, [], now)?.priceCents ??
                              price.priceCents,
                      ],
                  ]
                : [];
        }),
    );
}

export async function calculatePackage(
    scope: MedusaContainer,
    { items, price }: PackagePriceQuestion,
): Promise<CalculatedPackage> {
    const dishCents = await readDishCents(
        scope,
        items.map(({ product_id }) => product_id),
    );
    const dishesCents = items.reduce<Cents | null>(
        (sum, { amount, product_id }) => {
            const cents = dishCents.get(product_id);
            return sum === null || cents === undefined
                ? null
                : sum + cents * amount;
        },
        0,
    );
    if (dishesCents === null) {
        return { dishesCents, priceCents: null, savingCents: 0 };
    }
    const savingCents = packageSaving(dishesCents, price);
    return { dishesCents, priceCents: dishesCents - savingCents, savingCents };
}
