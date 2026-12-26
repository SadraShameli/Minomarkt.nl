import { Pieces } from '@minomarkt/shared/shapes/basics';
import { Dish, Package } from '@minomarkt/shared/shapes/catalogue';
import { DepositMode } from '@minomarkt/shared/values/order';
import * as z from 'zod';

export const DishForWindow = z.object({
    depositMode: z.enum(DepositMode),
    dish: Dish,
    hasStockAlert: z.boolean(),
});
export type DishForWindow = z.infer<typeof DishForWindow>;

export const PackageForWindow = z.object({
    dishes: z.array(Dish),
    maxItems: Pieces,
    maxPerDish: Pieces,
    offered: Package,
});
export type PackageForWindow = z.infer<typeof PackageForWindow>;
