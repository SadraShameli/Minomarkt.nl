import * as z from 'zod';

import { ActorKind, BlockReason, SignInWay } from '../values/people.ts';
import {
    Day,
    Id,
    LONGEST_EMAIL,
    LONGEST_NAME,
    Moment,
} from './basics.ts';

export const Contact = z.object({
    firstName: z.string(),
    lastName: z.string(),
    phone: z.string(),
    email: z.string().nullable(),
});
export type Contact = z.infer<typeof Contact>;

export const ContactInput = z.object({
    firstName: z.string().trim().min(1).max(LONGEST_NAME),
    lastName: z.string().trim().max(LONGEST_NAME),
    phone: z.string().trim().min(1).max(50),
    email: z
        .string()
        .trim()
        .max(LONGEST_EMAIL)
        .pipe(z.email())
        .nullable(),
});
export type ContactInput = z.infer<typeof ContactInput>;

export const PersonForStaff = z.object({
    kind: z.enum([ActorKind.Customer, ActorKind.Guest]),
    customerId: Id.nullable(),
    guestKey: Id.nullable(),
    contact: Contact,
    sameEmailAsAnother: z.boolean(),
    orders: z.int().nonnegative(),
    pickedUpOrders: z.int().nonnegative(),
    lastOrderAt: Moment.nullable(),
    points: z.object({
        balance: z.int(),
        pending: z.int(),
        held: z.int().nonnegative(),
        nextExpiry: z
            .object({ day: Day, points: z.int().positive() })
            .nullable(),
    }),
    blockedAddress: z
        .object({ reason: z.enum(BlockReason), at: Moment })
        .nullable(),
    signInWays: z.array(z.enum(SignInWay)),
    emailConfirmed: z.boolean(),
    customerSince: Moment.nullable(),
    lastSignInAt: Moment.nullable(),
});
export type PersonForStaff = z.infer<typeof PersonForStaff>;

const MOST_STARS = 5;
export const LONGEST_REVIEW = 2000;
export const LONGEST_REVIEWER_NAME = 245;

export const CustomerReview = z.object({
    dishId: Id,
    stars: z.int().min(1).max(MOST_STARS),
    text: z.string().trim().min(1).max(LONGEST_REVIEW),
    orderKey: Id.optional().catch(undefined),
});
export type CustomerReview = z.infer<typeof CustomerReview>;

export const GuestReview = CustomerReview.extend({
    name: z.string().trim().min(1).max(LONGEST_REVIEWER_NAME),
    email: z.string().trim().min(1).max(LONGEST_EMAIL).pipe(z.email()),
});
export type GuestReview = z.infer<typeof GuestReview>;
