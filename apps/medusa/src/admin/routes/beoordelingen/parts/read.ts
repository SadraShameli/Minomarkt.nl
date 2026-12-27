import { Moment } from '@minomarkt/shared/shapes/basics';
import { NamedPerson } from '@minomarkt/shared/shapes/staff';
import { ReviewState } from '@minomarkt/shared/values/people';
import { z } from 'zod';

export const REVIEWS = '/admin/shop/reviews';
export const REVIEWS_KEY = ['shop', 'reviews'] as const;

const count = z.int().nonnegative();

const Dish = z.object({ id: z.string(), name: z.string() });

export const ReviewForStaff = z.object({
    answer: z.string().nullable(),
    answeredAt: Moment.nullable(),
    decidedAt: Moment.nullable(),
    decidedBy: NamedPerson.nullable(),
    dish: Dish,
    id: z.string(),
    name: z.string().nullable(),
    order: z.object({ id: z.string(), number: z.string() }).nullable(),
    realBuyer: z.boolean(),
    receivedAt: Moment,
    stars: z.int().nullable(),
    state: z.enum(ReviewState),
    text: z.string().nullable(),
});

export type ReviewForStaff = z.infer<typeof ReviewForStaff>;

export const FoundReviews = z.object({
    dishes: z.array(Dish),
    numbers: z.record(z.enum(ReviewState), count),
    reviews: z.array(ReviewForStaff),
    total: count,
});
