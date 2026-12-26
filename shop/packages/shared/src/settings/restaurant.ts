import * as z from 'zod';

import { AcceptedPayment, RestaurantForSite } from '../shapes/site-settings.ts';
import {
    HttpsAddress,
    isWithoutDoubles,
    orEmpty,
    RequiredText,
    ShortText,
} from './fields.ts';

const { shape } = RestaurantForSite;

const Names = z.array(RequiredText).refine(isWithoutDoubles);

export const RestaurantSettings = z.object({
    photo: shape.photo.default(null),
    alternateNames: Names.default([]),
    cuisines: Names.default([]),
    priceRange: shape.priceRange.default(null),
    paymentAccepted: z
        .array(z.enum(AcceptedPayment))
        .refine(isWithoutDoubles)
        .default([]),
    areaServed: ShortText.default(''),
    acceptsReservations: shape.acceptsReservations.default(false),
    deliveryUrl: orEmpty(HttpsAddress),
});

export type RestaurantSettings = z.infer<typeof RestaurantSettings>;
