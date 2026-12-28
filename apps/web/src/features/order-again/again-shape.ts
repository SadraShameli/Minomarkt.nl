import { Id, Pieces } from '@minomarkt/shared/shapes/basics';
import { DishCard, Package } from '@minomarkt/shared/shapes/catalogue';
import { LineChoices } from '@minomarkt/shared/shapes/choices';
import * as z from 'zod';

const AgainDish = DishCard.pick({
    address: true,
    depositCents: true,
    googleId: true,
    googleName: true,
    hasChoices: true,
    id: true,
    localAddress: true,
    name: true,
    offer: true,
    photo: true,
    preorder: true,
    priceCents: true,
    unit: true,
}).extend({ choices: LineChoices, isPriceOfNow: z.boolean() });

const AgainPackage = Package.pick({
    address: true,
    googleId: true,
    googleName: true,
    id: true,
    localAddress: true,
    name: true,
    photo: true,
    savingCents: true,
}).extend({
    dishes: z.array(AgainDish.extend({ itemId: Id, pieces: Pieces })),
    hasChoices: z.boolean(),
    isPriceOfNow: z.boolean(),
});

export const AgainItems = z.object({
    items: z.array(
        z.union([
            z.object({ dish: AgainDish, pieces: Pieces }),
            z.object({ offered: AgainPackage, pieces: Pieces }),
        ]),
    ),
});
export type AgainItems = z.infer<typeof AgainItems>;
