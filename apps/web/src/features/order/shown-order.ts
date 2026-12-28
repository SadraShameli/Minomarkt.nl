import { Cents, Id, Moment } from '@minomarkt/shared/shapes/basics';
import { OrderLine, OrderView } from '@minomarkt/shared/shapes/order';
import * as z from 'zod';

import { DrawingName } from '~/components/drawings/names';
import { ShownPickupDay } from '~/features/account/orders/shown-orders';

import { OrderAction, OrderExtra, OrderTone } from './order-kinds';

const ShownButton = z.object({
    action: z.enum(OrderAction),
    label: z.string(),
    url: z.string().nullable(),
});

const PlacedButton = ShownButton.extend({ isBelow: z.boolean() });

const ShownExtra = z.object({
    buttons: z.array(ShownButton),
    kind: z.enum(OrderExtra),
    text: z.string(),
});

const ShownStep = z.object({
    drawing: z.enum([
        DrawingName.AccountPhone,
        DrawingName.Bag,
        DrawingName.Grill,
        DrawingName.Wrap,
    ]),
    isCurrent: z.boolean(),
    isDone: z.boolean(),
    label: z.string(),
    moment: Moment.nullable(),
});

const ShownDish = z.object({
    line: OrderLine.pick({
        address: true,
        choices: true,
        id: true,
        localAddress: true,
        name: true,
        photo: true,
        pieceCents: true,
        unit: true,
    }),
    pieces: z.number(),
    totalCents: Cents,
});

const ShownCopies = z.object({
    copies: z.number(),
    dishes: z.array(ShownDish),
    key: z.string(),
    name: z.string(),
    savingCents: Cents,
    totalCents: Cents,
});

const cents = z.number();

const ShownSums = z.object({
    coupons: z.array(z.object({ cents, code: z.string() })),
    deposit: z.object({ cents, isInside: z.boolean() }),
    differenceBackCents: cents,
    differenceOnItsWayCents: cents,
    looseSavingCents: cents,
    owedCents: cents,
    pointsCents: cents,
    refundedCents: cents,
    refundOnItsWayCents: cents,
    removed: z.array(z.object({ cents, name: z.string() })),
    subtotalCents: cents,
    totalCents: cents,
    vat: z.array(z.object({ cents, rate: z.number() })),
});

export const ShownOrder = z.object({
    buttons: z.array(PlacedButton),
    collector: z
        .object({ name: z.string(), phone: z.string() })
        .nullable(),
    contact: z.object({ name: z.string(), phone: z.string() }),
    drawing: z.enum([DrawingName.Clock, DrawingName.FilledBag]),
    entries: z.array(z.union([ShownCopies, ShownDish])),
    extras: z.array(ShownExtra),
    following: z
        .object({
            mostQuestions: z.number().nullable(),
            pauseMs: z.number(),
        })
        .nullable(),
    isReceived: z.boolean(),
    linkToKeep: z.string().nullable(),
    note: z.string(),
    number: Id,
    pickup: z
        .object({
            clock: z.string(),
            day: z.string(),
            label: z.string(),
            shownDay: ShownPickupDay,
        })
        .nullable(),
    placedAt: z.object({ date: z.string(), time: z.string() }),
    receipts: OrderView.shape.receipts,
    receivedAt: OrderView.shape.receivedAt,
    review: z
        .object({
            mayLeave: z.boolean(),
            merchantId: z.string(),
            order: z.object({
                email: z.string(),
                hasFailed: z.boolean(),
                number: Id,
                pickupDay: z.string(),
            }),
        })
        .nullable(),
    reviews: z.array(z.object({ name: z.string(), url: z.string() })),
    spoken: z.string(),
    steps: z.array(ShownStep),
    sums: ShownSums,
    text: z.string(),
    title: z.string(),
    tone: z.enum(OrderTone),
});
export type ShownOrder = z.infer<typeof ShownOrder>;
export type UsableButton = z.infer<typeof ShownButton>;
