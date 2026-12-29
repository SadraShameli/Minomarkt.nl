import * as z from 'zod';

import {
    CouponAddress,
    CouponMoment,
    DetailFault,
    MailLimitPeriod,
    ProblemCode,
} from '../problems.ts';
import { MessageKind } from '../values/message-kinds.ts';
import { TotalChange } from './amounts.ts';
import { Cents, ClockTime, Day, Id, Moment } from './basics.ts';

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
    problem(ProblemCode.ChangeNotExact, {}),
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
    problem(ProblemCode.NotVerified, {}),
    problem(ProblemCode.WrongPassword, {}),
    problem(ProblemCode.PasswordTooShort, { minimum: count }),
    problem(ProblemCode.AddressInUse, {}),
    problem(ProblemCode.AddressBlocked, {}),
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
