import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { PaymentType, RejectReason } from '@minomarkt/shared/values/measuring';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';

const REASONS: Readonly<Partial<Record<ProblemCode, RejectReason>>> = {
    [ProblemCode.OrderingOff]: RejectReason.ShoppingDisabled,
    [ProblemCode.TimeMissing]: RejectReason.PickupSlotMissing,
    [ProblemCode.NoTimeLeft]: RejectReason.PickupSlotMissing,
    [ProblemCode.TimeFull]: RejectReason.PickupSlotFull,
    [ProblemCode.TimeNotOffered]: RejectReason.PickupSlotNotOffered,
    [ProblemCode.DayClosed]: RejectReason.PickupSlotNotOffered,
    [ProblemCode.TimeInvalid]: RejectReason.PickupSlotInvalid,
    [ProblemCode.PickupNotConfirmed]: RejectReason.PickupAckMissing,
    [ProblemCode.InvalidPhone]: RejectReason.InvalidPhone,
    [ProblemCode.TooManyItems]: RejectReason.OrderLimit,
    [ProblemCode.TooManyOfDish]: RejectReason.OrderLimit,
    [ProblemCode.TooHeavy]: RejectReason.OrderLimit,
    [ProblemCode.PreorderOtherDay]: RejectReason.PreorderCartIssue,
    [ProblemCode.PreorderTooLate]: RejectReason.PreorderCartIssue,
    [ProblemCode.TooManyAttempts]: RejectReason.RateLimited,
    [ProblemCode.CouponUsed]: RejectReason.CouponUsageLimit,
    [ProblemCode.DetailsMissing]: RejectReason.FieldInvalid,
    [ProblemCode.InvalidEmail]: RejectReason.FieldInvalid,
};

const PAYMENT_TYPES: Readonly<Record<PayMethod, PaymentType>> = {
    [PayMethod.Ideal]: PaymentType.Ideal,
    [PayMethod.CreditCard]: PaymentType.CreditCard,
    [PayMethod.Bancontact]: PaymentType.Bancontact,
    [PayMethod.ApplePay]: PaymentType.ApplePay,
    [PayMethod.GooglePay]: PaymentType.GooglePay,
    [PayMethod.PayPal]: PaymentType.PayPal,
};

export type ChosenPayment =
    | { readonly way: typeof WayToPay.Cash }
    | { readonly way: typeof WayToPay.Online; readonly method: PayMethod };

export function rejectReasonOf(
    problem: Pick<ShopProblem, 'code'> | null,
): RejectReason {
    return (problem && REASONS[problem.code]) ?? RejectReason.Other;
}

export function paymentTypeOf(payment: ChosenPayment): PaymentType {
    return payment.way === WayToPay.Cash
        ? PaymentType.Cash
        : PAYMENT_TYPES[payment.method];
}
