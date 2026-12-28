export const OrderState = {
    WaitingForPayment: 'waiting_for_payment',
    PaymentExpired: 'payment_expired',
    Received: 'received',
    Preparing: 'preparing',
    Ready: 'ready',
    PickedUp: 'picked_up',
    NotPickedUp: 'not_picked_up',
    CancelRequested: 'cancel_requested',
    Cancelled: 'cancelled',
} as const;

export type OrderState = (typeof OrderState)[keyof typeof OrderState];

export const PayState = {
    ToPay: 'to_pay',
    Paid: 'paid',
    PartRefunded: 'part_refunded',
    Refunded: 'refunded',
    ChargedBack: 'charged_back',
} as const;

export type PayState = (typeof PayState)[keyof typeof PayState];

export const WayToPay = {
    Online: 'online',
    Cash: 'cash',
} as const;

export type WayToPay = (typeof WayToPay)[keyof typeof WayToPay];

export const PayMethod = {
    Ideal: 'ideal',
    CreditCard: 'creditcard',
    Bancontact: 'bancontact',
    ApplePay: 'applepay',
    GooglePay: 'googlepay',
    PayPal: 'paypal',
} as const;

export type PayMethod = (typeof PayMethod)[keyof typeof PayMethod];

export const DepositMode = {
    Off: 'off',
    Separate: 'separate',
    Included: 'included',
} as const;

export type DepositMode = (typeof DepositMode)[keyof typeof DepositMode];

export const VatDay = {
    OrderDay: 'order_day',
    PickupDay: 'pickup_day',
} as const;

export type VatDay = (typeof VatDay)[keyof typeof VatDay];

export const VatClass = {
    Low: 'low',
    High: 'high',
} as const;

export type VatClass = (typeof VatClass)[keyof typeof VatClass];

export const AmountPart = {
    Goods: 'goods',
    Deposit: 'deposit',
} as const;

export type AmountPart = (typeof AmountPart)[keyof typeof AmountPart];

export const OrderSource = {
    GoogleBusiness: 'google_business',
    GoogleAds: 'google_ads',
    SearchEngine: 'search',
    Instagram: 'instagram',
    Facebook: 'facebook',
    TikTok: 'tiktok',
    QrCode: 'qr',
    Email: 'email',
    ReorderLink: 'reorder_link',
    Campaign: 'campaign',
    Referral: 'referral',
    Direct: 'direct',
    Admin: 'admin',
    Unknown: 'unknown',
} as const;

export type OrderSource = (typeof OrderSource)[keyof typeof OrderSource];

export const CoolingOff = {
    None: 'none',
    Part: 'part',
    All: 'all',
} as const;

export type CoolingOff = (typeof CoolingOff)[keyof typeof CoolingOff];

export const BookingState = {
    Active: 'active',
    Freed: 'freed',
} as const;

export type BookingState = (typeof BookingState)[keyof typeof BookingState];

export const CouponUseState = {
    Held: 'held',
    Used: 'used',
    GivenBack: 'given_back',
} as const;

export type CouponUseState =
    (typeof CouponUseState)[keyof typeof CouponUseState];

export const PointsKind = {
    Earned: 'earned',
    Redeemed: 'redeemed',
    Reversed: 'reversed',
    Restored: 'restored',
    Expired: 'expired',
    Manual: 'manual',
} as const;

export type PointsKind = (typeof PointsKind)[keyof typeof PointsKind];

export const PointsState = {
    Pending: 'pending',
    Held: 'held',
    Final: 'final',
    Void: 'void',
} as const;

export type PointsState = (typeof PointsState)[keyof typeof PointsState];

export const PointsExpiry = {
    Never: 'never',
    Rolling: 'rolling',
    Inactivity: 'inactivity',
} as const;

export type PointsExpiry = (typeof PointsExpiry)[keyof typeof PointsExpiry];

export const PointsMaximum = {
    None: 'none',
    Percent: 'percent',
    Fixed: 'fixed',
} as const;

export type PointsMaximum = (typeof PointsMaximum)[keyof typeof PointsMaximum];

export const PointsRounding = {
    Floor: 'floor',
    Round: 'round',
} as const;

export type PointsRounding =
    (typeof PointsRounding)[keyof typeof PointsRounding];

export const PaymentState = {
    Creating: 'creating',
    Open: 'open',
    Pending: 'pending',
    Paid: 'paid',
    Failed: 'failed',
    Canceled: 'canceled',
    Expired: 'expired',
    Replaced: 'replaced',
} as const;

export type PaymentState = (typeof PaymentState)[keyof typeof PaymentState];

export const PaymentPurpose = {
    Order: 'order',
    Difference: 'difference',
} as const;

export type PaymentPurpose =
    (typeof PaymentPurpose)[keyof typeof PaymentPurpose];

export const PaymentOutcome = {
    None: 'none',
    Booked: 'booked',
    PaidBack: 'paid_back',
    Shown: 'shown',
} as const;

export type PaymentOutcome =
    (typeof PaymentOutcome)[keyof typeof PaymentOutcome];

export const RefundPurpose = {
    Order: 'order',
    Difference: 'difference',
} as const;

export type RefundPurpose = (typeof RefundPurpose)[keyof typeof RefundPurpose];

export const RefundWay = {
    Online: 'online',
    ByHand: 'by_hand',
} as const;

export type RefundWay = (typeof RefundWay)[keyof typeof RefundWay];

export const RefundState = {
    Requested: 'requested',
    Waiting: 'waiting',
    AtMollie: 'at_mollie',
    Done: 'done',
    Failed: 'failed',
} as const;

export type RefundState = (typeof RefundState)[keyof typeof RefundState];

export const RefundSource = {
    Staff: 'staff',
    System: 'system',
    MollieScreen: 'mollie_screen',
} as const;

export type RefundSource = (typeof RefundSource)[keyof typeof RefundSource];

export const AmountRowKind = {
    Sale: 'sale',
    Change: 'change',
    Refund: 'refund',
    RefundFailed: 'refund_failed',
    Chargeback: 'chargeback',
    ChargebackReversed: 'chargeback_reversed',
    Reversed: 'reversed',
} as const;

export type AmountRowKind = (typeof AmountRowKind)[keyof typeof AmountRowKind];

export const DocumentKind = {
    Receipt: 'receipt',
    RefundReceipt: 'refund_receipt',
    Invoice: 'invoice',
} as const;

export type DocumentKind = (typeof DocumentKind)[keyof typeof DocumentKind];

export const PaperLayout = {
    A4: 'a4',
    Thermal: 'thermal',
} as const;

export type PaperLayout = (typeof PaperLayout)[keyof typeof PaperLayout];

export const JobState = {
    Held: 'held',
    Queued: 'queued',
    Claimed: 'claimed',
    Submitting: 'submitting',
    Submitted: 'submitted',
    Failed: 'failed',
    Uncertain: 'uncertain',
    Cancelled: 'cancelled',
} as const;

export type JobState = (typeof JobState)[keyof typeof JobState];

export const Weekday = {
    Monday: 'monday',
    Tuesday: 'tuesday',
    Wednesday: 'wednesday',
    Thursday: 'thursday',
    Friday: 'friday',
    Saturday: 'saturday',
    Sunday: 'sunday',
} as const;

export type Weekday = (typeof Weekday)[keyof typeof Weekday];

export const PickupTimeState = {
    Free: 'free',
    Full: 'full',
    NotOffered: 'not_offered',
} as const;

export type PickupTimeState =
    (typeof PickupTimeState)[keyof typeof PickupTimeState];

export const LatePayment = {
    Over: 'over',
    Full: 'full',
} as const;

export type LatePayment = (typeof LatePayment)[keyof typeof LatePayment];

export const TotalChangeSubject = {
    Line: 'line',
    Discount: 'discount',
} as const;

export type TotalChangeSubject =
    (typeof TotalChangeSubject)[keyof typeof TotalChangeSubject];

export const TotalChangeKind = {
    Price: 'price',
    Choice: 'choice',
    Discount: 'discount',
    Gone: 'gone',
} as const;

export type TotalChangeKind =
    (typeof TotalChangeKind)[keyof typeof TotalChangeKind];

export const LineChange = {
    Added: 'added',
    Removed: 'removed',
    Changed: 'changed',
    Same: 'same',
} as const;

export type LineChange = (typeof LineChange)[keyof typeof LineChange];

export const CancelCause = {
    Customer: 'customer',
    Staff: 'staff',
    Unpaid: 'unpaid',
    Refunded: 'refunded',
    Changed: 'changed',
} as const;

export type CancelCause = (typeof CancelCause)[keyof typeof CancelCause];

export const HistoryKind = {
    State: 'state',
    Move: 'move',
    Note: 'note',
    Change: 'change',
    Payment: 'payment',
    Refund: 'refund',
    Chargeback: 'chargeback',
    Points: 'points',
    Coupon: 'coupon',
    Message: 'message',
    Print: 'print',
    Action: 'action',
} as const;

export type HistoryKind = (typeof HistoryKind)[keyof typeof HistoryKind];

export const AttentionKind = {
    PaymentNotBooked: 'payment_not_booked',
    LatePayment: 'late_payment',
    PaidOnlineAfterAll: 'paid_online_after_all',
    Chargeback: 'chargeback',
    MoneyBack: 'money_back',
    OverTheLimit: 'over_the_limit',
    RefundWaiting: 'refund_waiting',
    RefundFailed: 'refund_failed',
    PointsShort: 'points_short',
    StockShort: 'stock_short',
    WelcomeTwice: 'welcome_twice',
    CallCustomer: 'call_customer',
} as const;

export type AttentionKind = (typeof AttentionKind)[keyof typeof AttentionKind];

export const CartSubject = {
    Dish: 'dish',
    Choice: 'choice',
    Package: 'package',
    Coupon: 'coupon',
    Points: 'points',
} as const;

export type CartSubject = (typeof CartSubject)[keyof typeof CartSubject];

export const PointsFilter = {
    All: 'all',
    Negative: 'negative',
    Expiring: 'expiring',
    Pending: 'pending',
} as const;

export type PointsFilter = (typeof PointsFilter)[keyof typeof PointsFilter];

export const CouponState = {
    Active: 'active',
    Planned: 'planned',
    Expired: 'expired',
    LimitReached: 'limit_reached',
    Off: 'off',
} as const;

export type CouponState = (typeof CouponState)[keyof typeof CouponState];

export const POINTS_DISCOUNT = 'points';
