import * as z from 'zod';

import {
    DocumentKind,
    PayMethod,
    PayState,
    WayToPay,
} from '../values/order.ts';
import { AmountColumns, RateAmounts } from './amounts.ts';
import { Id, Moment, Pieces, SignedCents } from './basics.ts';
import { ChosenTime } from './cart-details.ts';
import { OrderedChoices } from './choices.ts';

export const receiptDataSchema = z.object({
    brand: z.string(),
    number: z.string(),
    createdLabel: z.string(),
    rows: z.array(z.object({ label: z.string(), value: z.string() })),
    items: z.array(
        z.object({
            qty: z.int().positive(),
            name: z.string(),
            amount: z.string(),
            meta: z.array(z.object({ key: z.string(), value: z.string() })),
        }),
    ),
    fees: z.array(z.object({ label: z.string(), amount: z.string() })),
    total: z.string(),
    note: z.string(),
    i18n: z.object({ totalLabel: z.string() }),
});
export type ReceiptData = z.infer<typeof receiptDataSchema>;

export const DocumentReference = z.object({
    number: z.string(),
    madeOn: Moment,
});
export type DocumentReference = z.infer<typeof DocumentReference>;

export const Seller = z.object({
    name: z.string(),
    legalName: z.string().nullable(),
    street: z.string(),
    postcode: z.string(),
    city: z.string(),
    phone: z.string(),
    email: z.string(),
    kvk: z.string(),
    vat: z.string().nullable(),
});
export type Seller = z.infer<typeof Seller>;

export const Buyer = z.object({
    company: z.string().trim().min(1).max(200),
    street: z.string().trim().min(1).max(200),
    postcode: z.string().trim().min(1).max(20),
    city: z.string().trim().min(1).max(100),
    vat: z.string().trim().max(50).nullable(),
    reference: z.string().trim().max(100).nullable(),
});
export type Buyer = z.infer<typeof Buyer>;

const Sources = z
    .array(z.object({ lineId: Id, cents: SignedCents }))
    .default([]);

export const Receipt = z.object({
    kind: z.enum(DocumentKind),
    number: z.string(),
    madeOn: Moment,
    orderNumber: z.string(),
    orderedAt: Moment,
    replaces: DocumentReference.nullable(),
    belongsTo: z.array(DocumentReference),
    seller: Seller,
    buyer: Buyer.nullable(),
    customer: z.object({ name: z.string(), phone: z.string() }).nullable(),
    pickup: z.nullable(ChosenTime),
    way: z.enum(WayToPay),
    method: z.enum(PayMethod).nullable(),
    payState: z.enum(PayState),
    paidCents: SignedCents.default(0),
    openCents: SignedCents.default(0),
    owedCents: SignedCents.default(0),
    refundedCents: SignedCents.default(0),
    lines: z.array(
        z.object({
            lineId: Id.nullable().default(null),
            name: z.string(),
            pieces: Pieces.nullable(),
            choices: OrderedChoices,
            packageName: z.string().nullable(),
            grossCents: SignedCents,
        }),
    ),
    removedDishes: z
        .array(
            z.object({
                name: z.string(),
                grossCents: SignedCents,
                sources: Sources,
            }),
        )
        .default([]),
    packageDiscounts: z.array(
        z.object({ name: z.string(), cents: SignedCents, sources: Sources }),
    ),
    coupons: z.array(z.object({ code: z.string(), cents: SignedCents })),
    pointsCents: SignedCents,
    depositCents: SignedCents,
    rates: z.array(RateAmounts),
    total: AmountColumns,
    note: z.string(),
});
export type Receipt = z.infer<typeof Receipt>;
