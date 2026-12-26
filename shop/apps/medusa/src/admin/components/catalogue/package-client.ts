import { PackagePrice } from '@minomarkt/shared/shapes/catalogue';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { PRODUCT_STATUS } from '../../../workflows/catalogue/product-status.ts';
import type {
    CalculatedPackage,
    ListedPackage,
    PackageForStaff,
} from '../../../workflows/catalogue/read/read-packages.ts';
import { PackageVersion } from '../../../workflows/catalogue/version-shapes.ts';
import { askShop } from '../access/ask-shop.ts';
import { CATALOGUE_KEY, readFromShop } from './catalogue-client.ts';

export const PACKAGES = '/admin/shop/packages';

const SAME_PRICE_MS = 60_000;

const Packages: z.ZodType<{ packages: ListedPackage[] }> = z.object({
    packages: z.array(
        z.object({
            address: z.string(),
            id: z.string(),
            name: z.string(),
            photoAddress: z.string().nullable(),
            position: z.number(),
            status: z.enum(PRODUCT_STATUS),
        }),
    ),
});

const Package: z.ZodType<PackageForStaff> = z.object({
    id: z.string(),
    package: PackageVersion,
    price: PackagePrice,
    version: z.string().nullable(),
});

const Calculated: z.ZodType<CalculatedPackage> = z.object({
    dishesCents: z.int().nullable(),
    priceCents: z.int().nullable(),
    savingCents: z.int(),
});

export const SavedPackage = z.object({ productId: z.string() });

export const PackageItems = z.array(
    z.object({ amount: z.int(), product_id: z.string() }),
);
export type PackageItems = z.infer<typeof PackageItems>;

export function packageAddress(id: string) {
    return `${PACKAGES}/${id}` as const;
}

export function usePackages() {
    return useQuery({
        queryFn: async () =>
            (await readFromShop(PACKAGES, Packages)).packages,
        queryKey: [...CATALOGUE_KEY, 'packages'],
    });
}

export function usePackage(id: string) {
    return useQuery({
        queryFn: () => readFromShop(packageAddress(id), Package),
        queryKey: [...CATALOGUE_KEY, 'package', id],
    });
}

async function calculateDishes(items: PackageItems): Promise<number | null> {
    const asked = await askShop(`${PACKAGES}/price`, {
        body: { items, price: { rule: PriceRule.Sum } },
    });
    if (!asked.isDone) {
        throw new Error('The price could not be calculated');
    }
    return Calculated.parse(asked.answer).dishesCents;
}

export function useDishesPrice(items: PackageItems) {
    return useQuery({
        enabled: items.length > 0,
        queryFn: () => calculateDishes(items),
        queryKey: ['shop', 'package-price', items],
        refetchOnMount: 'always',
        retry: false,
        staleTime: SAME_PRICE_MS,
    });
}
