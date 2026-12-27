import { Pieces } from '@minomarkt/shared/shapes/basics';
import { Dish, DishCard, Package } from '@minomarkt/shared/shapes/catalogue';
import { DepositMode } from '@minomarkt/shared/values/order';
import * as z from 'zod';

export const WindowDish = DishCard.extend({
    choiceGroups: Dish.shape.choiceGroups,
    description: Dish.shape.description,
    descriptionIsIngredients: Dish.shape.descriptionIsIngredients,
});
export type WindowDish = z.infer<typeof WindowDish>;

const WindowPackage = Package.omit({
    description: true,
    price: true,
    salesRank: true,
    searchDescription: true,
    searchTitle: true,
    subtitle: true,
    updatedAt: true,
});

export const DishForWindow = z.object({
    depositMode: z.enum(DepositMode),
    dish: WindowDish,
    hasStockAlert: z.boolean(),
});
export type DishForWindow = z.infer<typeof DishForWindow>;

export const PackageForWindow = z.object({
    dishes: z.array(WindowDish),
    maxItems: Pieces,
    maxPerDish: Pieces,
    offered: WindowPackage,
});
export type PackageForWindow = z.infer<typeof PackageForWindow>;
