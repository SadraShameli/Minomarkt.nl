import { Cents, Id, Moment } from '@minomarkt/shared/shapes/basics';
import { Photo } from '@minomarkt/shared/shapes/catalogue';
import { OrderForStaff, OrderView } from '@minomarkt/shared/shapes/order';
import type { Contact } from '@minomarkt/shared/shapes/people';
import { RequestForStaff } from '@minomarkt/shared/shapes/requests';
import * as z from 'zod';

import { LinkAddress } from './addresses.ts';

const inEveryMail = {
    number: true,
    state: true,
    payState: true,
    way: true,
    method: true,
    lines: true,
    removedDishes: true,
    amounts: true,
    pickup: true,
    contact: true,
    placedAt: true,
    late: true,
    paidCents: true,
    openCents: true,
    owedCents: true,
    points: true,
} as const;

const Collector = z.object({ name: z.string(), phone: z.string() });

export const CustomerOrder = OrderView.pick({
    ...inEveryMail,
    note: true,
}).extend({
    collector: Collector.nullable(),
    paidAt: Moment.nullable(),
    address: LinkAddress,
    againAddress: LinkAddress,
});
export type CustomerOrder = z.infer<typeof CustomerOrder>;

export const ShopOrder = OrderForStaff.pick({
    ...inEveryMail,
    id: true,
    heldUntil: true,
    cancelCause: true,
    cancelReason: true,
    language: true,
    collector: true,
    origin: true,
    payments: true,
    notes: true,
}).extend({
    allergensToAvoid: OrderForStaff.shape.allergensToAvoid.default([]),
    refunds: OrderForStaff.shape.refunds.default([]),
});
export type ShopOrder = z.infer<typeof ShopOrder>;

export const OrderValues = z.object({ order: CustomerOrder });

export const RefundValues = OrderValues.extend({
    amountCents: Cents.nullable().default(null),
    refundedEarlierCents: Cents.default(0),
});

export const PersonValues = z.object({ firstName: z.string() });

export const SmsValues = z.object({ name: z.string(), number: z.string() });

export const LinkValues = z.object({
    address: LinkAddress,
    expiresAt: Moment,
});

export const PersonalLinkValues = PersonValues.extend(LinkValues.shape);

export const MailDish = z.object({
    id: Id,
    name: z.string(),
    photo: Photo.nullable(),
    choices: z.array(z.string()),
    priceCents: Cents.nullable(),
});
export type MailDish = z.infer<typeof MailDish>;

export const MailRequest = RequestForStaff.pick({
    id: true,
    form: true,
    box: true,
    name: true,
    email: true,
    phone: true,
    answers: true,
    page: true,
    sentAt: true,
});
export type MailRequest = z.infer<typeof MailRequest>;

export function fullName({ firstName, lastName }: Contact): string {
    return `${firstName} ${lastName}`.trim();
}
