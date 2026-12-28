import type { LineChoices } from '@minomarkt/shared/shapes/choices';

import type { SeenDish } from './order-actions';

export type DishToSee = Omit<SeenDish, 'choices' | 'isPriceOfNow'>;

export function seenDish(
    {
        address,
        depositCents,
        googleId,
        googleName,
        hasChoices,
        id,
        localAddress,
        name,
        offer,
        photo,
        preorder,
        priceCents,
        unit,
    }: DishToSee,
    choices: LineChoices,
    isPriceOfNow: boolean,
): SeenDish {
    return {
        address,
        choices,
        depositCents,
        googleId,
        googleName,
        hasChoices,
        id,
        isPriceOfNow,
        localAddress,
        name,
        offer,
        photo,
        preorder,
        priceCents,
        unit,
    };
}
