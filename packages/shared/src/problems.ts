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
    NotVerified: 'not_verified',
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
    ChangeNotExact: 'change_not_exact',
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
    AddressBlocked: 'address_blocked',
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
    Month: 'month',
} as const;

export type MailLimitPeriod =
    (typeof MailLimitPeriod)[keyof typeof MailLimitPeriod];
