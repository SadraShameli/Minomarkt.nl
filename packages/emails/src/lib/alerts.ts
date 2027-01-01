import { LimitName } from '@minomarkt/shared/limits';
import { MailMonth } from '@minomarkt/shared/mail-month';
import {
    Cents,
    Day,
    Id,
    Moment,
    Pieces,
} from '@minomarkt/shared/shapes/basics';
import { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import { LONGEST_EMAIL } from '@minomarkt/shared/values/lengths';
import {
    AlertKind,
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import {
    LatePayment,
    OrderState,
    PayMethod,
    PointsKind,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind, PrivacyKind } from '@minomarkt/shared/values/people';
import * as z from 'zod';

import { LinkValues, MailDish, MailRequest, ShopOrder } from './values.ts';

export const PaymentAvailability = z.object({
    unknown: z.boolean(),
    missing: z.array(
        z.object({ method: z.enum(PayMethod), amountCents: Cents }),
    ),
});
export type PaymentAvailability = z.infer<typeof PaymentAvailability>;

export const CheckoutIssue = {
    Start: 'start',
    Redirect: 'redirect',
    EarlyReturn: 'early_return',
    Unpaid: 'unpaid',
} as const;

export type CheckoutIssue = (typeof CheckoutIssue)[keyof typeof CheckoutIssue];

export const SentBackCause = {
    PaidTwice: 'paid_twice',
    OrderCancelled: 'order_cancelled',
} as const;

export type SentBackCause = (typeof SentBackCause)[keyof typeof SentBackCause];

export const SmsFault = {
    NoNumber: 'no_number',
    Refused: 'refused',
    NotDelivered: 'not_delivered',
} as const;

export type SmsFault = (typeof SmsFault)[keyof typeof SmsFault];

export const KeyedService = {
    Mollie: 'mollie',
    Lettermint: 'lettermint',
    Bird: 'bird',
    Telegram: 'telegram',
    Google: 'google',
    GoogleMaps: 'google_maps',
    Brevo: 'brevo',
    Algolia: 'algolia',
    Postcode: 'postcode',
} as const;

export type KeyedService = (typeof KeyedService)[keyof typeof KeyedService];

export const KeyFault = {
    Missing: 'missing',
    Unreadable: 'unreadable',
    Refused: 'refused',
    NoCredit: 'no_credit',
    QuotaUsed: 'quota_used',
    MailsRefused: 'mails_refused',
    PermissionGone: 'permission_gone',
} as const;

export type KeyFault = (typeof KeyFault)[keyof typeof KeyFault];

const Email = z.email().max(LONGEST_EMAIL);
const aboutOrder = { orderId: Id, number: z.string() };
const aboutCustomer = { customerId: Id, name: z.string() };
const dueOrder = {
    ...aboutOrder,
    state: z.enum(OrderState),
    pickup: ChosenTime,
    minutes: z.int().nonnegative(),
    toCollectCents: Cents.default(0),
};
const outside = { ...aboutOrder, amountCents: Cents, day: Day };
const stock = { dish: MailDish, left: z.int().nonnegative() };
const booking = { ...aboutOrder, booking: z.enum(PointsKind) };
const chat = { chat: z.string() };
const dishCheck = { dishId: Id, name: z.string() };

const FullOrder = z.object({ order: ShopOrder });

export const ALERT_VALUES = {
    [AlertKind.OrderNew]: FullOrder,
    [AlertKind.OrderCancelled]: FullOrder,
    [AlertKind.OrderFailed]: FullOrder,
    [AlertKind.OrderDue]: z.object({
        alert: z.literal(AlertKind.OrderDue),
        ...dueOrder,
    }),
    [AlertKind.OrderOverdue]: z.object({
        alert: z.literal(AlertKind.OrderOverdue),
        ...dueOrder,
    }),
    [AlertKind.RefundFailed]: z.object({
        ...aboutOrder,
        amountCents: Cents,
        reason: z.string(),
        cancelRequested: z.boolean(),
    }),
    [AlertKind.Chargeback]: z.object({
        alert: z.literal(AlertKind.Chargeback),
        ...outside,
        mustGoBack: z.boolean(),
        isCancelled: z.boolean().default(true),
    }),
    [AlertKind.OutsideRefund]: z.object({
        alert: z.literal(AlertKind.OutsideRefund),
        ...outside,
    }),
    [AlertKind.LatePayment]: z.object({
        ...aboutOrder,
        amountCents: Cents,
        late: z.enum(LatePayment),
    }),
    [AlertKind.PaidOnlineAfterAll]: z.object({
        alert: z.literal(AlertKind.PaidOnlineAfterAll),
        ...aboutOrder,
        amountCents: Cents,
    }),
    [AlertKind.PaymentSentBack]: z.object({
        alert: z.literal(AlertKind.PaymentSentBack),
        ...aboutOrder,
        amountCents: Cents,
        cause: z.enum(SentBackCause),
        tellsCustomer: z.boolean().default(true),
    }),
    [AlertKind.PaymentCheck]: z.object({
        alert: z.literal(AlertKind.PaymentCheck),
        ...aboutOrder,
        checkout: z
            .object({
                issue: z.enum(CheckoutIssue),
                method: z.enum(PayMethod).nullable(),
            })
            .nullable()
            .default(null),
        expectedCents: Cents,
        received: z
            .object({
                amountCents: Cents,
                currency: z.string().regex(/^[A-Z]{3}$/),
            })
            .nullable(),
    }),
    [AlertKind.StockLow]: z.object(stock),
    [AlertKind.StockOut]: z.object({ dish: MailDish }),
    [AlertKind.StockBelow]: z.object({
        ...aboutOrder,
        dish: MailDish,
        short: Pieces,
    }),
    [AlertKind.PointsFailed]: z.union([
        z.object(booking),
        z.object({ booking: z.enum(PointsKind), customerId: Id }),
    ]),
    [AlertKind.PointsSkipped]: z.object(booking),
    [AlertKind.PointsShort]: z.object({
        ...aboutOrder,
        needed: z.int().nonnegative(),
        available: z.int().nonnegative(),
    }),
    [AlertKind.PointsNegative]: z.object({
        ...aboutCustomer,
        balance: z.int(),
        orderNumber: z.string().nullable(),
    }),
    [AlertKind.WelcomeTwice]: z.object({
        ...aboutOrder,
        earlierNumber: z.string(),
    }),
    [AlertKind.RequestNew]: z.object({ request: MailRequest }),
    [AlertKind.ReviewNew]: z.object({
        reviewId: Id,
        dish: MailDish,
        stars: z.int().min(1).max(5),
        text: z.string(),
        name: z.string(),
        realBuyer: z.boolean(),
    }),
    [AlertKind.AccountNew]: z.object({
        ...aboutCustomer,
        email: Email,
        registeredAt: Moment,
    }),
    [AlertKind.PasswordChanged]: z.object({
        accountId: Id,
        account: z.enum([ActorKind.Customer, ActorKind.Staff]),
        name: z.string(),
        email: Email,
        changedAt: Moment,
    }),
    [AlertKind.StaffEmailChanged]: z.object({
        staffId: Id,
        name: z.string(),
        oldEmail: Email,
        newEmail: Email,
    }),
    [AlertKind.EmailByHand]: z.object({
        ...aboutCustomer,
        oldEmail: Email,
    }),
    [AlertKind.PrivacyRequest]: z.object({
        requestId: Id,
        request: z.enum(PrivacyKind),
        confirmedAt: Moment,
    }),
    [AlertKind.OptOutFailed]: z.object({
        customerId: Id.nullable(),
        email: Email,
        isGivenUp: z.boolean(),
    }),
    [AlertKind.SmsFailed]: z.object({
        ...aboutOrder,
        message: z.string().min(1),
        phone: z.string(),
        fault: z.enum(SmsFault),
    }),
    [AlertKind.MessageFailed]: z.object({
        message: z.string().min(1),
        channel: z.enum(MessageChannel),
        orderNumber: z.string().nullable(),
        lastTriedAt: Moment,
    }),
    [AlertKind.BotRemoved]: z.object({
        alert: z.literal(AlertKind.BotRemoved),
        ...chat,
    }),
    [AlertKind.BotBlocked]: z.object({
        alert: z.literal(AlertKind.BotBlocked),
        ...chat,
    }),
    [AlertKind.BotPromoted]: z.object({
        alert: z.literal(AlertKind.BotPromoted),
        ...chat,
    }),
    [AlertKind.ChatRenumbered]: z.object({
        alert: z.literal(AlertKind.ChatRenumbered),
        ...chat,
    }),
    [AlertKind.DishNoVat]: z.object({
        alert: z.literal(AlertKind.DishNoVat),
        ...dishCheck,
    }),
    [AlertKind.PreorderNoLimit]: z.object({
        alert: z.literal(AlertKind.PreorderNoLimit),
        ...dishCheck,
    }),
    [AlertKind.PublishRefused]: z.object({
        alert: z.literal(AlertKind.PublishRefused),
        ...dishCheck,
        reason: z.string(),
    }),
    [AlertKind.KeysUnreadable]: z.object({
        alert: z.literal(AlertKind.KeysUnreadable),
        service: z.enum(KeyedService),
        fault: z.enum(KeyFault),
    }),
    [AlertKind.MailboxConfirm]: LinkValues,
    [AlertKind.MailboxChanged]: z.object({ newEmail: Email }),
    [AlertKind.PaymentWayOn]: z.object({
        way: z.union([z.enum(PayMethod), z.literal(WayToPay.Cash)]),
    }),
    [AlertKind.OrderingStillOff]: z.object({
        alert: z.literal(AlertKind.OrderingStillOff),
        reopensAt: Moment,
    }),
    [AlertKind.ChoiceStockWrong]: z.object({
        alert: z.literal(AlertKind.ChoiceStockWrong),
        ...dishCheck,
        choice: z.string(),
        orderNumber: z.string().nullable(),
    }),
    [AlertKind.SearchRefreshRefused]: z.object({
        alert: z.literal(AlertKind.SearchRefreshRefused),
        found: z.int().nonnegative(),
        present: z.int().nonnegative(),
    }),
    [AlertKind.PaymentAvailability]: PaymentAvailability.extend({
        alert: z.literal(AlertKind.PaymentAvailability),
    }),
    [AlertKind.CardUnavailable]: z.object({
        alert: z.literal(AlertKind.CardUnavailable),
    }),
    [AlertKind.GoogleFailed]: z.object({
        alert: z.literal(AlertKind.GoogleFailed),
        dish: z.string().nullable(),
    }),
    [AlertKind.FiguresDiffer]: z.object({
        alert: z.literal(AlertKind.FiguresDiffer),
        from: Day,
        until: Day,
        differenceCents: Cents,
    }),
    [AlertKind.EraseFailed]: z.object({
        alert: z.literal(AlertKind.EraseFailed),
        requestId: Id,
        confirmedAt: Moment,
    }),
    [AlertKind.JobFailed]: z.object({
        alert: z.literal(AlertKind.JobFailed),
        job: z.string(),
        part: z.string().nullable(),
        failedAt: Moment,
    }),
    [AlertKind.MailLimitReached]: z.object({
        alert: z.literal(AlertKind.MailLimitReached),
        limit: z.enum([
            LimitName.AccountMailTotal,
            LimitName.NewAddressMailTotal,
            ...Object.values(MailMonth),
        ]),
    }),
} as const satisfies Readonly<Record<AlertKind, z.ZodType>>;

export type AlertValues<Kind extends AlertKind> = z.infer<
    (typeof ALERT_VALUES)[Kind]
>;

export const ALERT_MAILS = {
    [AlertKind.OrderNew]: MessageKind.ShopOrderNew,
    [AlertKind.OrderCancelled]: MessageKind.ShopOrderCancelled,
    [AlertKind.OrderFailed]: MessageKind.ShopOrderFailed,
    [AlertKind.OrderDue]: MessageKind.ShopOrderDue,
    [AlertKind.OrderOverdue]: MessageKind.ShopOrderDue,
    [AlertKind.RefundFailed]: MessageKind.ShopRefundFailed,
    [AlertKind.Chargeback]: MessageKind.ShopPaymentOutside,
    [AlertKind.OutsideRefund]: MessageKind.ShopPaymentOutside,
    [AlertKind.LatePayment]: MessageKind.ShopPaymentLate,
    [AlertKind.PaidOnlineAfterAll]: MessageKind.ShopPaymentCheck,
    [AlertKind.PaymentSentBack]: MessageKind.ShopPaymentCheck,
    [AlertKind.PaymentCheck]: MessageKind.ShopPaymentCheck,
    [AlertKind.StockLow]: MessageKind.ShopStockLow,
    [AlertKind.StockOut]: MessageKind.ShopStockOut,
    [AlertKind.StockBelow]: MessageKind.ShopStockBelow,
    [AlertKind.PointsFailed]: MessageKind.ShopPointsFailed,
    [AlertKind.PointsSkipped]: MessageKind.ShopPointsSkipped,
    [AlertKind.PointsShort]: MessageKind.ShopPointsShort,
    [AlertKind.PointsNegative]: MessageKind.ShopPointsNegative,
    [AlertKind.WelcomeTwice]: MessageKind.ShopWelcomeTwice,
    [AlertKind.RequestNew]: null,
    [AlertKind.ReviewNew]: MessageKind.ShopReviewNew,
    [AlertKind.AccountNew]: MessageKind.ShopAccountNew,
    [AlertKind.PasswordChanged]: MessageKind.ShopPasswordChanged,
    [AlertKind.StaffEmailChanged]: MessageKind.ShopStaffEmailChanged,
    [AlertKind.EmailByHand]: MessageKind.ShopEmailByHand,
    [AlertKind.PrivacyRequest]: MessageKind.ShopPrivacyRequest,
    [AlertKind.OptOutFailed]: MessageKind.ShopOptOutFailed,
    [AlertKind.SmsFailed]: MessageKind.ShopSmsFailed,
    [AlertKind.MessageFailed]: MessageKind.ShopMessageFailed,
    [AlertKind.BotRemoved]: MessageKind.ShopTelegram,
    [AlertKind.BotBlocked]: MessageKind.ShopTelegram,
    [AlertKind.BotPromoted]: MessageKind.ShopTelegram,
    [AlertKind.ChatRenumbered]: MessageKind.ShopTelegram,
    [AlertKind.DishNoVat]: MessageKind.ShopSetupProblem,
    [AlertKind.PreorderNoLimit]: MessageKind.ShopSetupProblem,
    [AlertKind.PublishRefused]: MessageKind.ShopSetupProblem,
    [AlertKind.KeysUnreadable]: MessageKind.ShopSetupProblem,
    [AlertKind.MailboxConfirm]: MessageKind.ShopMailboxConfirm,
    [AlertKind.MailboxChanged]: MessageKind.ShopMailboxChanged,
    [AlertKind.PaymentWayOn]: MessageKind.ShopPaymentWayOn,
    [AlertKind.OrderingStillOff]: MessageKind.ShopSetupProblem,
    [AlertKind.ChoiceStockWrong]: MessageKind.ShopTechnical,
    [AlertKind.SearchRefreshRefused]: MessageKind.ShopTechnical,
    [AlertKind.PaymentAvailability]: MessageKind.ShopTechnical,
    [AlertKind.CardUnavailable]: MessageKind.ShopTechnical,
    [AlertKind.GoogleFailed]: MessageKind.ShopTechnical,
    [AlertKind.FiguresDiffer]: MessageKind.ShopTechnical,
    [AlertKind.EraseFailed]: MessageKind.ShopTechnical,
    [AlertKind.JobFailed]: MessageKind.ShopTechnical,
    [AlertKind.MailLimitReached]: MessageKind.ShopTechnical,
} as const satisfies Readonly<Record<AlertKind, MessageKind | null>>;
