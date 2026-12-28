import * as z from 'zod';

import { LONGEST_NAME } from '../values/lengths.ts';
import { PointsKind } from '../values/order.ts';
import { NewsletterChange } from '../values/people.ts';
import { ClockTime, Day, Id, Moment, SignedCents } from './basics.ts';
import { OrderView } from './order.ts';

const MOST_LAST_ORDERS = 3;
const count = z.int().nonnegative();
const PageNumber = z.coerce.number().int().positive().default(1);
const name = z.string().trim().max(LONGEST_NAME);

export const OwnOrderKind = {
    Open: 'open',
    PickedUp: 'picked_up',
    NotPickedUp: 'not_picked_up',
    Cancelled: 'cancelled',
} as const;
export type OwnOrderKind = (typeof OwnOrderKind)[keyof typeof OwnOrderKind];

export const MessageChoices = z.object({
    newsletter: z.boolean(),
    reminder: z.boolean(),
    reviewRequest: z.boolean(),
});
export type MessageChoices = z.infer<typeof MessageChoices>;

export const Account = z.object({
    customerId: Id,
    email: z.string(),
    emailConfirmed: z.boolean(),
    firstName: z.string(),
    lastName: z.string(),
    phone: z.string(),
    displayName: z.string(),
    hasPassword: z.boolean(),
    googleConnected: z.boolean(),
    points: z.object({ balance: z.int(), pending: z.int() }).nullable(),
    messages: MessageChoices,
    pickupTime: ClockTime.nullable(),
    pickupTimes: z.array(ClockTime),
});
export type Account = z.infer<typeof Account>;

export const AccountOverview = z.object({
    nextOrder: OrderView.nullable(),
    lastOrders: z.array(OrderView).max(MOST_LAST_ORDERS),
    ordersToClaim: count.nullable(),
});
export type AccountOverview = z.infer<typeof AccountOverview>;

export const OrderedBefore = z.object({ orderedBefore: z.boolean() });
export type OrderedBefore = z.infer<typeof OrderedBefore>;

export const DetailsInput = z.object({
    firstName: name,
    lastName: name,
    displayName: name,
});
export type DetailsInput = z.infer<typeof DetailsInput>;

export const OwnOrdersQuestion = z.object({
    search: z.string().trim().max(100).default(''),
    kind: z.enum(OwnOrderKind).nullable().default(null),
    page: PageNumber,
});
export type OwnOrdersQuestion = z.infer<typeof OwnOrdersQuestion>;

export const OwnOrders = z.object({
    orders: z.array(OrderView),
    total: count,
    perKind: z.record(z.enum(OwnOrderKind), count),
});
export type OwnOrders = z.infer<typeof OwnOrders>;

export const PointsQuestion = z.object({
    kind: z
        .enum([PointsKind.Earned, PointsKind.Redeemed])
        .nullable()
        .default(null),
    page: PageNumber,
});
export type PointsQuestion = z.infer<typeof PointsQuestion>;

export const OwnPoints = z.object({
    balance: z.int(),
    pending: z.int(),
    nextExpiry: z.object({ day: Day, points: z.int().positive() }).nullable(),
    entries: z.array(
        z.object({
            id: Id,
            kind: z.enum(PointsKind),
            pending: z.boolean(),
            points: z.int(),
            valueCents: SignedCents,
            balance: z.int().nullable(),
            orderNumber: z.string().nullable(),
            at: Moment,
        }),
    ),
    total: count,
});
export type OwnPoints = z.infer<typeof OwnPoints>;

export const SavedMessages = z.object({
    messages: MessageChoices,
    newsletterChange: z.enum(NewsletterChange).nullable(),
});
export type SavedMessages = z.infer<typeof SavedMessages>;

export const PreferredTime = z.object({ time: ClockTime.nullable() });
export type PreferredTime = z.infer<typeof PreferredTime>;

export const ClaimedOrders = z.discriminatedUnion('linkSent', [
    z.object({ linkSent: z.literal(true) }),
    z.object({
        linkSent: z.literal(false),
        orders: count,
        points: count,
        pendingPoints: count,
    }),
]);
export type ClaimedOrders = z.infer<typeof ClaimedOrders>;
