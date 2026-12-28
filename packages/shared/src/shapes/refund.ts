import * as z from 'zod';

import { LONGEST_REASON } from '../values/lengths.ts';
import { MessageKind } from '../values/message-kinds.ts';
import {
    CancelCause,
    LineChange,
    OrderState,
    PayMethod,
    RefundSource,
    RefundWay,
    WayToPay,
} from '../values/order.ts';
import { Amounts, LineAmounts, RateAmounts } from './amounts.ts';
import {
    Cents,
    Day,
    Id,
    Moment,
    Pieces,
    Reason,
    SignedCents,
} from './basics.ts';
import { LineChoices, OrderedChoices } from './choices.ts';
import { ActorInput, NamedPerson } from './staff.ts';

export const RefundWhat = {
    Lines: 'lines',
    Amount: 'amount',
    All: 'all',
} as const;
export type RefundWhat = (typeof RefundWhat)[keyof typeof RefundWhat];

export const RefundTarget = z.discriminatedUnion('what', [
    z.object({
        what: z.literal(RefundWhat.Lines),
        lines: z.array(z.object({ lineId: Id, pieces: Pieces })).min(1),
    }),
    z.object({
        what: z.literal(RefundWhat.Amount),
        amountCents: Cents.positive(),
    }),
    z.object({ what: z.literal(RefundWhat.All) }),
]);
export type RefundTarget = z.infer<typeof RefundTarget>;

export const StockAnswer = z.object({
    lineId: Id,
    choiceId: Id.nullable(),
    backInStock: z.boolean(),
});
export type StockAnswer = z.infer<typeof StockAnswer>;

export const PreviewRefundInput = z.object({
    orderId: Id,
    target: RefundTarget,
});
export type PreviewRefundInput = z.infer<typeof PreviewRefundInput>;

export const RefundPreview = z.object({
    key: Id,
    orderId: Id,
    target: RefundTarget,
    amountCents: Cents,
    owedDifferenceCents: Cents,
    paidCents: Cents,
    refundedBeforeCents: Cents,
    chargedBackCents: Cents,
    leftAfterCents: Cents,
    lines: z.array(LineAmounts),
    rates: z.array(RateAmounts),
    pointsGivenBack: z.int().nonnegative(),
    pointsTakenOff: z.int().nonnegative(),
    stockQuestions: z.array(
        z.object({
            lineId: Id,
            choiceId: Id.nullable(),
            name: z.string(),
            pieces: Pieces,
        }),
    ),
    payments: z.array(
        z.object({
            way: z.enum(RefundWay),
            method: z.enum(PayMethod).nullable(),
            amountCents: Cents,
            waitsUntil: Moment.nullable(),
        }),
    ),
    cancelsOrder: z.boolean(),
    stateAfter: z.enum(OrderState),
    messages: z.array(z.enum(MessageKind)),
});
export type RefundPreview = z.infer<typeof RefundPreview>;

export const ChangePreview = z.object({
    key: Id,
    orderId: Id,
    lines: z.array(
        z.object({
            lineId: Id.nullable(),
            name: z.string(),
            change: z.enum(LineChange),
            oldPieces: z.int().nonnegative(),
            newPieces: z.int().nonnegative(),
            oldChoices: OrderedChoices,
            newChoices: LineChoices,
            oldCents: Cents,
            newCents: Cents,
        }),
    ),
    old: Amounts,
    new: Amounts,
    paidCents: Cents,
    differenceCents: SignedCents,
    way: z.enum(WayToPay),
    lostPackages: z.array(z.object({ name: z.string(), savingCents: Cents })),
    refunds: z.array(z.object({ way: z.enum(RefundWay), amountCents: Cents })),
});
export type ChangePreview = z.infer<typeof ChangePreview>;

const OrderInput = ActorInput.extend({ orderId: Id });

export const RefundOrderInput = OrderInput.extend({
    previewKey: Id,
    target: RefundTarget,
    reason: Reason,
    stock: z.array(StockAnswer),
});
export type RefundOrderInput = z.infer<typeof RefundOrderInput>;

export const RefundByHandInput = OrderInput.extend({
    amountCents: Cents.positive(),
    day: Day,
    reason: Reason,
    triesAgain: Id.nullable(),
});
export type RefundByHandInput = z.infer<typeof RefundByHandInput>;

export const CancelOrderInput = OrderInput.extend({
    cause: z.enum(CancelCause),
    reason: z.string().trim().max(LONGEST_REASON),
    seenState: z.enum(OrderState).optional(),
});
export type CancelOrderInput = z.infer<typeof CancelOrderInput>;

export const FinishCancelInput = z.object({ orderId: Id });
export type FinishCancelInput = z.infer<typeof FinishCancelInput>;

export const SendRefundInput = z
    .object({
        orderId: Id,
        amountCents: Cents.positive().optional(),
        lines: z
            .array(z.object({ lineId: Id, pieces: Pieces }))
            .min(1)
            .optional(),
        source: z.enum(RefundSource),
        person: NamedPerson.nullable(),
        reason: z.string().trim().max(LONGEST_REASON),
        changeId: Id.optional(),
        retryOf: Id.optional(),
    })
    .refine(
        ({ amountCents, lines }) =>
            (amountCents === undefined) !== (lines === undefined),
        { path: ['amountCents'], error: 'amount_or_lines' },
    );
export type SendRefundInput = z.infer<typeof SendRefundInput>;

export const BookRefundInput = z.object({ refundId: Id });
export type BookRefundInput = z.infer<typeof BookRefundInput>;

export const BookChargebackInput = z.object({
    chargebackId: Id,
    reversedOn: Day.nullable(),
});
export type BookChargebackInput = z.infer<typeof BookChargebackInput>;
