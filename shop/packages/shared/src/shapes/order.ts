import * as z from 'zod';

import { ShopProblem } from '../problems.ts';
import {
    AlertKind,
    MessageChannel,
    MessageKind,
    MessageResult,
    MessageState,
} from '../values/message-kinds.ts';
import {
    AttentionKind,
    DocumentKind,
    HistoryKind,
    JobState,
    LatePayment,
    OrderState,
    PaymentOutcome,
    PaymentPurpose,
    PaymentState,
    PayMethod,
    PayState,
    PointsKind,
    RefundPurpose,
    RefundSource,
    RefundState,
    RefundWay,
    WayToPay,
} from '../values/order.ts';
import { Channel } from '../values/people.ts';
import { ActionResult, StaffAction } from '../values/staff-actions.ts';
import { AmountColumns, Amounts, LineAmounts, TotalChange } from './amounts.ts';
import {
    Cents,
    Day,
    Id,
    LONGEST_NOTE,
    Moment,
    Pieces,
    Reason,
    SignedCents,
} from './basics.ts';
import { CoolingOffAnswer, DishOrder, PackageOrder } from './cart.ts';
import { OrderedPackage, Photo } from './catalogue.ts';
import { ChoiceAnswers, OrderedChoices, Term } from './choices.ts';
import { MeasuredItem, OrderMeasuring, OrderOrigin } from './measuring.ts';
import { Contact, ContactInput } from './people.ts';
import { ChosenTime } from './pickup.ts';
import { ActorInput, NamedPerson } from './staff.ts';

export const OrderLine = z.object({
    id: Id,
    dishId: Id.nullable(),
    googleId: Id.nullable(),
    address: z.string().nullable(),
    productNumber: z.string().nullable(),
    name: z.string(),
    photo: Photo.nullable(),
    pieces: z.int().nonnegative(),
    choices: OrderedChoices,
    package: OrderedPackage.nullable(),
    allergens: z.array(Term),
    allergensChecked: z.boolean(),
    mailNote: z.string(),
    pieceCents: Cents,
    amounts: z.array(LineAmounts),
    refundedPieces: z.int().nonnegative(),
    refunded: AmountColumns,
});
export type OrderLine = z.infer<typeof OrderLine>;

export const OrderReceipt = z.object({
    id: Id,
    kind: z.enum(DocumentKind),
    number: z.string(),
    madeOn: Moment,
});
export type OrderReceipt = z.infer<typeof OrderReceipt>;

const Possible = z.discriminatedUnion('possible', [
    z.object({ possible: z.literal(true) }),
    z.object({ possible: z.literal(false), reason: ShopProblem }),
]);

const OrderPoints = z.object({
    spent: z.int().nonnegative(),
    expected: z.int().nonnegative(),
    earned: z.int().nonnegative(),
    givenBack: z.int().nonnegative(),
    takenOff: z.int().nonnegative(),
});

const shared = {
    number: z.string(),
    state: z.enum(OrderState),
    payState: z.enum(PayState),
    way: z.enum(WayToPay),
    method: z.enum(PayMethod).nullable(),
    lines: z.array(OrderLine),
    amounts: Amounts,
    pickup: ChosenTime.nullable(),
    contact: Contact,
    collector: z.object({ name: z.string(), phone: z.string() }).nullable(),
    placedAt: Moment,
    receivedAt: Moment.nullable(),
    pickedUpAt: Moment.nullable(),
    endedAt: Moment.nullable(),
    heldUntil: Moment.nullable(),
    late: z.enum(LatePayment).nullable(),
    paidCents: Cents,
    openCents: SignedCents,
    points: OrderPoints.nullable(),
    receipts: z.array(OrderReceipt),
};

export const OrderView = z.object({
    ...shared,
    account: z.boolean(),
    note: z.string(),
    pickupChanged: z.boolean(),
    lastAttempt: z
        .object({
            method: z.enum(PayMethod).nullable(),
            state: z.enum(PaymentState),
            startedAt: Moment,
            payAddress: z.string().nullable(),
        })
        .nullable(),
    refunds: z.array(
        z.object({
            id: Id,
            amountCents: Cents,
            purpose: z.enum(RefundPurpose),
            state: z.enum(RefundState),
            way: z.enum(RefundWay),
            at: Moment,
        }),
    ),
    returnedCents: Cents,
    returningCents: Cents.default(0),
    chargeback: z.object({ amountCents: Cents, on: Day }).nullable(),
    coolingOff: CoolingOffAnswer,
    withdrawalAskedAt: Moment.nullable(),
    possible: z.object({
        pay: Possible,
        otherWay: Possible,
        change: Possible,
        cancel: Possible,
        again: Possible,
        withdraw: Possible,
    }),
});
export type OrderView = z.infer<typeof OrderView>;

export const OrderNote = z.object({
    id: Id,
    text: z.string(),
    person: NamedPerson.nullable(),
    fromCustomer: z.boolean(),
    visibleToCustomer: z.boolean(),
    at: Moment,
});
export type OrderNote = z.infer<typeof OrderNote>;

const happened = {
    at: Moment,
    person: NamedPerson.nullable(),
    channel: z.enum(Channel),
};

export const HistoryEntry = z.discriminatedUnion('kind', [
    z.object({
        kind: z.literal(HistoryKind.State),
        ...happened,
        from: z.enum(OrderState).nullable(),
        to: z.enum(OrderState),
        reason: z.string(),
    }),
    z.object({
        kind: z.literal(HistoryKind.Move),
        ...happened,
        from: ChosenTime.nullable(),
        to: ChosenTime,
    }),
    z.object({
        kind: z.literal(HistoryKind.Note),
        ...happened,
        text: z.string(),
    }),
    z.object({
        kind: z.literal(HistoryKind.Change),
        ...happened,
        oldCents: Cents,
        newCents: Cents,
    }),
    z.object({
        kind: z.literal(HistoryKind.Payment),
        ...happened,
        method: z.enum(PayMethod).nullable(),
        state: z.enum(PaymentState),
        amountCents: Cents,
    }),
    z.object({
        kind: z.literal(HistoryKind.Refund),
        ...happened,
        purpose: z.enum(RefundPurpose),
        state: z.enum(RefundState),
        amountCents: Cents,
        reason: z.string(),
    }),
    z.object({
        kind: z.literal(HistoryKind.Chargeback),
        ...happened,
        reversed: z.boolean(),
        amountCents: Cents,
    }),
    z.object({
        kind: z.literal(HistoryKind.Points),
        ...happened,
        points: z.int(),
        pointsKind: z.enum(PointsKind),
    }),
    z.object({
        kind: z.literal(HistoryKind.Coupon),
        ...happened,
        code: z.string(),
        givenBack: z.boolean(),
    }),
    z.object({
        kind: z.literal(HistoryKind.Message),
        ...happened,
        message: z.union([z.enum(MessageKind), z.enum(AlertKind)]),
        by: z.enum(MessageChannel),
        state: z.enum(MessageState),
        result: z.enum(MessageResult).nullable(),
    }),
    z.object({
        kind: z.literal(HistoryKind.Print),
        ...happened,
        state: z.enum(JobState),
    }),
    z.object({
        kind: z.literal(HistoryKind.Action),
        ...happened,
        action: z.enum(StaffAction),
        result: z.enum(ActionResult),
    }),
]);
export type HistoryEntry = z.infer<typeof HistoryEntry>;

export const OrderForStaff = z.object({
    ...shared,
    id: Id,
    customerId: Id.nullable(),
    channel: z.enum(Channel),
    enteredBy: NamedPerson.nullable(),
    origin: OrderOrigin,
    marketingRefused: z.boolean(),
    getsMessages: z.boolean(),
    allergensToAvoid: z.array(Term),
    linesToAvoid: z.array(Id),
    toCollectCents: Cents,
    leftToRefundCents: Cents,
    payments: z.array(
        z.object({
            id: Id,
            mollieNumber: z.string().nullable(),
            method: z.enum(PayMethod).nullable(),
            purpose: z.enum(PaymentPurpose),
            state: z.enum(PaymentState),
            outcome: z.enum(PaymentOutcome),
            amountCents: Cents,
            startedAt: Moment,
            paidAt: Moment.nullable(),
        }),
    ),
    cash: z.array(
        z.object({
            id: Id,
            amountCents: Cents,
            receivedAt: Moment,
            person: NamedPerson.nullable(),
            takenBackAt: Moment.nullable(),
        }),
    ),
    refunds: z.array(
        z.object({
            id: Id,
            amountCents: Cents,
            purpose: z.enum(RefundPurpose),
            ofReturnedPayment: z.boolean(),
            way: z.enum(RefundWay),
            state: z.enum(RefundState),
            source: z.enum(RefundSource),
            reason: z.string(),
            person: NamedPerson.nullable(),
            at: Moment,
            triedAgainAt: Moment.nullable(),
        }),
    ),
    chargebacks: z.array(
        z.object({
            id: Id,
            amountCents: Cents,
            on: Day,
            reversedOn: Day.nullable(),
        }),
    ),
    notes: z.array(OrderNote),
    history: z.array(HistoryEntry),
    attention: z.array(
        z.object({
            kind: z.enum(AttentionKind),
            amountCents: Cents.nullable(),
            points: z.int().nullable(),
        }),
    ),
});
export type OrderForStaff = z.infer<typeof OrderForStaff>;

export const OrderInShort = z.object({
    id: Id,
    number: z.string(),
    state: z.enum(OrderState),
    payState: z.enum(PayState),
    way: z.enum(WayToPay),
    method: z.enum(PayMethod).nullable(),
    pickup: ChosenTime.nullable(),
    placedAt: Moment,
    name: z.string(),
    phone: z.string(),
    dishes: z.array(
        z.object({
            name: z.string(),
            pieces: Pieces,
            choices: OrderedChoices,
        }),
    ),
    customerNote: z.string(),
    hasStaffNote: z.boolean(),
    totalCents: Cents,
    toCollectCents: Cents,
});
export type OrderInShort = z.infer<typeof OrderInShort>;

const NotAdded = z.object({
    name: z.string(),
    address: z.string().nullable(),
    problem: ShopProblem,
});

export const OrderAgain = z.object({
    added: z.array(MeasuredItem),
    skipped: z.array(NotAdded),
    separated: z.array(NotAdded),
});
export type OrderAgain = z.infer<typeof OrderAgain>;

const OrderInput = ActorInput.extend({ orderId: Id });
const Seen = z.object({
    seenState: z.enum(OrderState).optional(),
    seenStart: Moment.optional(),
});

export const PlaceOrderInput = ActorInput.extend({
    cartId: Id,
    expectedTotalCents: Cents,
    agreedChanges: z.array(TotalChange),
    pickup: ChosenTime,
    pickupConfirmed: z.boolean(),
    way: z.enum(WayToPay),
    method: z.enum(PayMethod).nullable(),
    cardToken: z.string().min(1).max(500).nullable(),
    orderPass: z.string().min(1).max(200).nullable(),
    overTheLimit: z.boolean(),
    origin: OrderOrigin,
    measuring: OrderMeasuring.nullable(),
}).refine(
    ({ way, method, channel }) =>
        way === WayToPay.Cash ||
        method !== null ||
        channel === Channel.Dashboard,
    { path: ['method'], error: 'method_missing' },
);
export type PlaceOrderInput = z.infer<typeof PlaceOrderInput>;

export const PlacedOrder = z.object({
    orderId: Id,
    number: z.string(),
    address: z.string(),
    payAddress: z.string().nullable(),
});
export type PlacedOrder = z.infer<typeof PlacedOrder>;

export const StartPaymentInput = OrderInput.extend({
    method: z.enum(PayMethod).nullable(),
    cardToken: z.string().min(1).max(500).nullable(),
});
export type StartPaymentInput = z.infer<typeof StartPaymentInput>;

export const RetryPaymentInput = StartPaymentInput.extend({
    method: z.enum(PayMethod),
});
export type RetryPaymentInput = z.infer<typeof RetryPaymentInput>;

export const ChangeWayOfPayingInput = z.discriminatedUnion('way', [
    OrderInput.extend({ way: z.literal(WayToPay.Cash) }),
    RetryPaymentInput.extend({ way: z.literal(WayToPay.Online) }),
]);
export type ChangeWayOfPayingInput = z.infer<typeof ChangeWayOfPayingInput>;

export const HandleMessageInput = z.object({ messageId: Id });
export type HandleMessageInput = z.infer<typeof HandleMessageInput>;

export const SettlePaymentInput = z.object({ orderId: Id, paymentId: Id });
export type SettlePaymentInput = z.infer<typeof SettlePaymentInput>;

export const RecordCashInput = OrderInput;
export type RecordCashInput = z.infer<typeof RecordCashInput>;

export const ExpireHoldInput = z.union([
    z.object({ orderId: Id }),
    z.object({ cartId: Id }),
]);
export type ExpireHoldInput = z.infer<typeof ExpireHoldInput>;

export const EndUnpaidInput = z.object({ orderId: Id });
export type EndUnpaidInput = z.infer<typeof EndUnpaidInput>;

export const OrderStepInput = OrderInput.extend(Seen.shape);
export type OrderStepInput = z.infer<typeof OrderStepInput>;

export const HandOverInput = ActorInput.extend({
    orders: z
        .array(z.object({ orderId: Id, ...Seen.shape }))
        .min(1)
        .max(50),
});
export type HandOverInput = z.infer<typeof HandOverInput>;

export const CorrectStepInput = OrderStepInput.required({
    seenState: true,
}).extend({ reason: Reason });
export type CorrectStepInput = z.infer<typeof CorrectStepInput>;

export const DelayOrderInput = OrderStepInput.required({ seenStart: true });
export type DelayOrderInput = z.infer<typeof DelayOrderInput>;

export const MoveOrderInput = OrderStepInput.extend({
    pickup: ChosenTime,
    overTheLimit: z.boolean(),
    otherPreorderDay: z.boolean(),
});
export type MoveOrderInput = z.infer<typeof MoveOrderInput>;

export const ChangeContactInput = OrderInput.extend({ contact: ContactInput });
export type ChangeContactInput = z.infer<typeof ChangeContactInput>;

export const ChangeOrderInput = OrderStepInput.extend({
    previewKey: Id,
    lines: z.array(
        z.object({
            lineId: Id,
            pieces: z.int().nonnegative(),
            choices: ChoiceAnswers.optional(),
        }),
    ),
    newDishes: z.array(DishOrder),
    newPackages: z.array(PackageOrder),
    payDifference: z.enum(WayToPay),
    tellCustomer: z.boolean(),
});
export type ChangeOrderInput = z.infer<typeof ChangeOrderInput>;

export const EnterOrderInput = ActorInput.extend({
    customerId: Id.nullable(),
    contact: ContactInput,
    note: z.string().trim().max(LONGEST_NOTE),
    dishes: z.array(DishOrder),
    packages: z.array(PackageOrder),
    pickup: ChosenTime,
    overTheLimit: z.boolean(),
    way: z.enum(WayToPay),
    method: z.enum(PayMethod).nullable(),
    couponCode: z.string().trim().min(1).max(100).nullable(),
    points: z.int().nonnegative(),
    expectedTotalCents: Cents,
}).refine(({ dishes, packages }) => dishes.length + packages.length > 0, {
    path: ['dishes'],
    error: 'cart_empty',
});
export type EnterOrderInput = z.infer<typeof EnterOrderInput>;
