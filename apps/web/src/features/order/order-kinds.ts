export const OrderRow = {
    PaymentBeingMade: 1,
    PaymentOpen: 2,
    PaymentFailed: 3,
    ExpiredStillFree: 4,
    ExpiredTimeOver: 5,
    ExpiredTimeGone: 6,
    ExpiredPartsGone: 7,
    ExpiredBankChecks: 8,
    ReceivedPaid: 9,
    ReceivedNothingToPay: 10,
    ReceivedToPayInShop: 11,
    PaidAfterTime: 12,
    PaidWhenFull: 13,
    Preparing: 14,
    Ready: 15,
    PickedUp: 16,
    NotPickedUpPaid: 17,
    NotPickedUpUnpaid: 18,
    CancelRequested: 19,
    CancelledUnpaid: 20,
    CancelledMoneyOnItsWay: 21,
    CancelledMoneyBack: 22,
    CancelledRefundFailed: 23,
} as const;

export type OrderRow = (typeof OrderRow)[keyof typeof OrderRow];

export const OrderTone = { Dark: 'dark', Sand: 'sand' } as const;

export type OrderTone = (typeof OrderTone)[keyof typeof OrderTone];

export const OrderAction = {
    Again: 'again',
    Cancel: 'cancel',
    Change: 'change',
    Contact: 'contact',
    ContinuePaying: 'continue_paying',
    OtherWay: 'other_way',
    Pay: 'pay',
    Refresh: 'refresh',
    Review: 'review',
    SignIn: 'sign_in',
} as const;

export type OrderAction = (typeof OrderAction)[keyof typeof OrderAction];

export const OrderExtra = {
    Chargeback: 'chargeback',
    Difference: 'difference',
    OnlineFailed: 'online_failed',
    OnlineOpen: 'online_open',
    PaidTwice: 'paid_twice',
    PaidTwiceStillOwed: 'paid_twice_still_owed',
    PointsEarned: 'points_earned',
    PointsExpected: 'points_expected',
    PointsGivenBack: 'points_given_back',
    PointsInvitation: 'points_invitation',
    PointsTakenOff: 'points_taken_off',
    TimeChanged: 'time_changed',
} as const;

export type OrderExtra = (typeof OrderExtra)[keyof typeof OrderExtra];
