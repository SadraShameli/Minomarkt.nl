import * as z from 'zod';

import { TotalChange } from './shapes/amounts.ts';
import { Cents, ClockTime, Day, Id, Moment } from './shapes/basics.ts';
import { MessageKind } from './values/message-kinds.ts';

export const ProblemCode = {
    OrderingOff: 'ordering_off',
    TotalChanged: 'total_changed',
    CartEmpty: 'cart_empty',
    CartAlreadyOrdered: 'cart_already_ordered',
    DetailsMissing: 'details_missing',
    InvalidPhone: 'invalid_phone',
    InvalidEmail: 'invalid_email',
    PickupNotConfirmed: 'pickup_not_confirmed',
    TimeMissing: 'time_missing',
    TimeInvalid: 'time_invalid',
    TimeFull: 'time_full',
    TimeNotOffered: 'time_not_offered',
    DayClosed: 'day_closed',
    PreorderOtherDay: 'preorder_other_day',
    PreorderTooLate: 'preorder_too_late',
    NoTimeLeft: 'no_time_left',
    DishOff: 'dish_off',
    ChoiceOff: 'choice_off',
    ChoiceRequired: 'choice_required',
    ChoiceTooFew: 'choice_too_few',
    ChoiceTooMany: 'choice_too_many',
    NotEnoughStock: 'not_enough_stock',
    HasYourAllergen: 'has_your_allergen',
    PackageIncomplete: 'package_incomplete',
    DishGone: 'dish_gone',
    LineGone: 'line_gone',
    PackageGone: 'package_gone',
    TooManyItems: 'too_many_items',
    TooManyOfDish: 'too_many_of_dish',
    TooHeavy: 'too_heavy',
    TooManyAttempts: 'too_many_attempts',
    CouponUnknown: 'coupon_unknown',
    CouponExpired: 'coupon_expired',
    CouponMinimum: 'coupon_minimum',
    CouponMaximum: 'coupon_maximum',
    CouponUsed: 'coupon_used',
    CouponStandsAlone: 'coupon_stands_alone',
    CouponNotForThese: 'coupon_not_for_these',
    CouponNotForAll: 'coupon_not_for_all',
    CouponNotOnOffer: 'coupon_not_on_offer',
    CouponEmail: 'coupon_email',
    CouponAlreadyAdded: 'coupon_already_added',
    PointsTooFew: 'points_too_few',
    PointsMinimum: 'points_minimum',
    PointsMaximum: 'points_maximum',
    PaymentNotPossible: 'payment_not_possible',
    PaymentUnanswered: 'payment_unanswered',
    RefundTooMuch: 'refund_too_much',
    RefundWaiting: 'refund_waiting',
    RefundRefused: 'refund_refused',
    NotAllowed: 'not_allowed',
    NeedsConfirmation: 'needs_confirmation',
    ConfirmationUsed: 'confirmation_used',
    ConfirmationExpired: 'confirmation_expired',
    AlreadyDone: 'already_done',
    NotPossibleNow: 'not_possible_now',
    ChangedMeanwhile: 'changed_meanwhile',
    StockChanged: 'stock_changed',
    StillUsed: 'still_used',
    ConditionCircle: 'condition_circle',
    LinkUsed: 'link_used',
    LinkExpired: 'link_expired',
    LinkUnknown: 'link_unknown',
    SignInFailed: 'sign_in_failed',
    WrongPassword: 'wrong_password',
    PasswordTooShort: 'password_too_short',
    AddressInUse: 'address_in_use',
    GoogleInUse: 'google_in_use',
    GoogleUnconfirmed: 'google_unconfirmed',
    SecondStepNeeded: 'second_step_needed',
    MailLimit: 'mail_limit',
    MessageOff: 'message_off',
    PostcodeInvalid: 'postcode_invalid',
    PostcodeUnknown: 'postcode_unknown',
    PostcodeUnavailable: 'postcode_unavailable',
    NotFound: 'not_found',
    Busy: 'busy',
} as const;

export type ProblemCode = (typeof ProblemCode)[keyof typeof ProblemCode];

export const DetailFault = {
    Required: 'required',
    TooLong: 'too_long',
    Invalid: 'invalid',
} as const;

export type DetailFault = (typeof DetailFault)[keyof typeof DetailFault];

export const CouponMoment = {
    Before: 'before',
    After: 'after',
} as const;

export type CouponMoment = (typeof CouponMoment)[keyof typeof CouponMoment];

export const CouponAddress = {
    Missing: 'missing',
    Other: 'other',
} as const;

export type CouponAddress = (typeof CouponAddress)[keyof typeof CouponAddress];

export const MailLimitPeriod = {
    Day: 'day',
    Hour: 'hour',
} as const;

export type MailLimitPeriod =
    (typeof MailLimitPeriod)[keyof typeof MailLimitPeriod];

const count = z.int().nonnegative();

const Named = z.object({ id: Id, name: z.string() });

const MissingDetail = z.discriminatedUnion('fault', [
    z.object({ field: z.string(), fault: z.literal(DetailFault.Required) }),
    z.object({
        field: z.string(),
        fault: z.literal(DetailFault.TooLong),
        maximum: count,
    }),
    z.object({ field: z.string(), fault: z.literal(DetailFault.Invalid) }),
]);

const time = { day: Day, start: ClockTime, end: ClockTime };

const stateOfNow = {
    state: z.string().nullable(),
    person: z.string().nullable(),
    at: Moment.nullable(),
};

function problem<Code extends ProblemCode, Shape extends z.ZodRawShape>(
    code: Code,
    values: Shape,
) {
    return z.object({ code: z.literal(code), values: z.object(values) });
}

export const ShopProblem = z.discriminatedUnion('code', [
    problem(ProblemCode.OrderingOff, { reopensAt: Moment.nullable() }),
    problem(ProblemCode.TotalChanged, {
        oldCents: Cents,
        newCents: Cents,
        changes: z.array(TotalChange),
    }),
    problem(ProblemCode.CartEmpty, {}),
    problem(ProblemCode.CartAlreadyOrdered, { address: z.string() }),
    problem(ProblemCode.DetailsMissing, {
        fields: z.array(MissingDetail).min(1),
    }),
    problem(ProblemCode.InvalidPhone, {}),
    problem(ProblemCode.InvalidEmail, {}),
    problem(ProblemCode.PickupNotConfirmed, {}),
    problem(ProblemCode.TimeMissing, {}),
    problem(ProblemCode.TimeInvalid, {}),
    problem(ProblemCode.TimeFull, { ...time }),
    problem(ProblemCode.TimeNotOffered, { ...time }),
    problem(ProblemCode.DayClosed, { day: Day }),
    problem(ProblemCode.PreorderOtherDay, { dish: Named, day: Day }),
    problem(ProblemCode.PreorderTooLate, { dish: Named, deadline: Moment }),
    problem(ProblemCode.NoTimeLeft, {}),
    problem(ProblemCode.DishOff, { dish: Named }),
    problem(ProblemCode.ChoiceOff, {
        dish: Named,
        group: Named,
        choice: Named,
    }),
    problem(ProblemCode.ChoiceRequired, { dish: Named, group: Named }),
    problem(ProblemCode.ChoiceTooFew, {
        dish: Named,
        group: Named,
        minimum: count,
    }),
    problem(ProblemCode.ChoiceTooMany, {
        dish: Named,
        group: Named,
        maximum: count,
    }),
    problem(ProblemCode.NotEnoughStock, { item: Named, left: count }),
    problem(ProblemCode.HasYourAllergen, {
        dish: Named,
        choice: Named.nullable(),
        allergens: z.array(Named).min(1),
    }),
    problem(ProblemCode.PackageIncomplete, { package: Named }),
    problem(ProblemCode.DishGone, { dish: Named }),
    problem(ProblemCode.LineGone, {}),
    problem(ProblemCode.PackageGone, {}),
    problem(ProblemCode.TooManyItems, { maximum: count }),
    problem(ProblemCode.TooManyOfDish, { dish: Named, maximum: count }),
    problem(ProblemCode.TooHeavy, { maximumKg: count }),
    problem(ProblemCode.TooManyAttempts, {
        waitSeconds: count,
        limit: z.string(),
    }),
    problem(ProblemCode.CouponUnknown, { code: z.string() }),
    problem(ProblemCode.CouponExpired, {
        code: z.string(),
        moment: z.enum(CouponMoment),
    }),
    problem(ProblemCode.CouponMinimum, {
        code: z.string(),
        amountCents: Cents,
    }),
    problem(ProblemCode.CouponMaximum, {
        code: z.string(),
        amountCents: Cents,
    }),
    problem(ProblemCode.CouponUsed, { code: z.string() }),
    problem(ProblemCode.CouponStandsAlone, { code: z.string() }),
    problem(ProblemCode.CouponNotForThese, { code: z.string() }),
    problem(ProblemCode.CouponNotForAll, { code: z.string() }),
    problem(ProblemCode.CouponNotOnOffer, { code: z.string() }),
    problem(ProblemCode.CouponEmail, {
        code: z.string(),
        address: z.enum(CouponAddress),
    }),
    problem(ProblemCode.CouponAlreadyAdded, { code: z.string() }),
    problem(ProblemCode.PointsTooFew, { balance: z.int() }),
    problem(ProblemCode.PointsMinimum, { minimum: count }),
    problem(ProblemCode.PointsMaximum, { maximum: count }),
    problem(ProblemCode.PaymentNotPossible, {}),
    problem(ProblemCode.PaymentUnanswered, {}),
    problem(ProblemCode.RefundTooMuch, { maximumCents: Cents }),
    problem(ProblemCode.RefundWaiting, {}),
    problem(ProblemCode.RefundRefused, {}),
    problem(ProblemCode.NotAllowed, {}),
    problem(ProblemCode.NeedsConfirmation, {
        code: z.string(),
        expiresAt: Moment,
        lines: z.array(z.string()),
        orders: z.object({ count, refundCents: Cents }).nullable(),
    }),
    problem(ProblemCode.ConfirmationUsed, {}),
    problem(ProblemCode.ConfirmationExpired, {}),
    problem(ProblemCode.AlreadyDone, { ...stateOfNow }),
    problem(ProblemCode.NotPossibleNow, { ...stateOfNow }),
    problem(ProblemCode.ChangedMeanwhile, {
        ...stateOfNow,
        start: Moment.nullable(),
    }),
    problem(ProblemCode.StockChanged, {
        name: z.string(),
        now: z.int().nullable(),
    }),
    problem(ProblemCode.StillUsed, { by: z.array(Named).min(1) }),
    problem(ProblemCode.ConditionCircle, { groups: z.array(Named).min(1) }),
    problem(ProblemCode.LinkUsed, {}),
    problem(ProblemCode.LinkExpired, {}),
    problem(ProblemCode.LinkUnknown, {}),
    problem(ProblemCode.SignInFailed, {}),
    problem(ProblemCode.WrongPassword, {}),
    problem(ProblemCode.PasswordTooShort, { minimum: count }),
    problem(ProblemCode.AddressInUse, {}),
    problem(ProblemCode.GoogleInUse, {}),
    problem(ProblemCode.GoogleUnconfirmed, {}),
    problem(ProblemCode.SecondStepNeeded, {}),
    problem(ProblemCode.MailLimit, { period: z.enum(MailLimitPeriod) }),
    problem(ProblemCode.MessageOff, { kind: z.enum(MessageKind) }),
    problem(ProblemCode.PostcodeInvalid, {}),
    problem(ProblemCode.PostcodeUnknown, {}),
    problem(ProblemCode.PostcodeUnavailable, {}),
    problem(ProblemCode.NotFound, {}),
    problem(ProblemCode.Busy, {}),
]);

export type ShopProblem = z.infer<typeof ShopProblem>;

export type ProblemValues<Code extends ProblemCode> = Extract<
    ShopProblem,
    { code: Code }
>['values'];
