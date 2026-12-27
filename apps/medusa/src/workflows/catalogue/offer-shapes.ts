import { Cents, Id, Moment } from '@minomarkt/shared/shapes/basics';
import { z } from 'zod';

export const OfferState = {
    Draft: 'draft',
    Ended: 'ended',
    Planned: 'planned',
    Running: 'running',
} as const;

export type OfferState = (typeof OfferState)[keyof typeof OfferState];

export const NoWasPrice = {
    NotCheaper: 'not_cheaper',
    TooNew: 'too_new',
} as const;

export type NoWasPrice = (typeof NoWasPrice)[keyof typeof NoWasPrice];

const NamedDish = z.object({ id: Id, name: z.string() });

export const OfferForOwner = z.object({
    dish: NamedDish,
    endsAt: Moment.nullable(),
    id: Id,
    listId: Id,
    listName: z.string(),
    offerCents: Cents,
    otherDishes: z.array(NamedDish),
    priceCents: Cents.nullable(),
    savedState: z.string(),
    startsAt: Moment.nullable(),
    state: z.enum(OfferState),
    wasCents: Cents.nullable(),
    whyNoWasPrice: z.enum(NoWasPrice).nullable(),
});

export type OfferForOwner = z.infer<typeof OfferForOwner>;

export const DishPriceHistory = z.object({
    dish: NamedDish,
    prices: z.array(
        z.object({
            from: Moment,
            id: Id,
            offerCents: Cents.nullable(),
            priceCents: Cents,
            to: Moment.nullable(),
        }),
    ),
});

export type DishPriceHistory = z.infer<typeof DishPriceHistory>;
