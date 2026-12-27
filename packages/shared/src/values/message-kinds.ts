export const MessageKind = {
    OrderConfirmed: 'order_confirmed',
    OrderReceivedShort: 'order_received_short',
    OrderReady: 'order_ready',
    OrderCancelled: 'order_cancelled',
    OrderCancelledShort: 'order_cancelled_short',
    OrderFinished: 'order_finished',
    OrderUnpaid: 'order_unpaid',
    OrderOnHold: 'order_on_hold',
    PaymentFailed: 'payment_failed',
    PaymentLink: 'payment_link',
    PaymentReturned: 'payment_returned',
    OrderDetails: 'order_details',
    OrderReminder: 'order_reminder',
    OrderRefunded: 'order_refunded',
    OrderPartRefunded: 'order_part_refunded',
    OrderNote: 'order_note',
    ReviewRequest: 'review_request',
    Receipt: 'receipt',
    ReceiptRefunded: 'receipt_refunded',
    ReceiptPartRefunded: 'receipt_part_refunded',
    WithdrawalReceived: 'withdrawal_received',
    OrderReadySms: 'order_ready_sms',
    OrderConfirmedSms: 'order_confirmed_sms',
    OrderCancelledSms: 'order_cancelled_sms',
    OrderDelayedSms: 'order_delayed_sms',
    OrderNoteSms: 'order_note_sms',
    SignInLink: 'sign_in_link',
    SignInLinkNew: 'sign_in_link_new',
    SignInLinkCheckout: 'sign_in_link_checkout',
    PasswordReset: 'password_reset',
    EmailConfirm: 'email_confirm',
    EmailChangeConfirm: 'email_change_confirm',
    EmailChangeNotice: 'email_change_notice',
    SignInLinkStaff: 'sign_in_link_staff',
    AccountCreated: 'account_created',
    PasswordChanged: 'password_changed',
    AccountCreatedSetPassword: 'account_created_set_password',
    EmailChanged: 'email_changed',
    PrivacyConfirmCopy: 'privacy_confirm_copy',
    PrivacyConfirmErase: 'privacy_confirm_erase',
    PrivacyCopyReady: 'privacy_copy_ready',
    PrivacyErased: 'privacy_erased',
    StockAlertConfirm: 'stock_alert_confirm',
    StockAlertConfirmed: 'stock_alert_confirmed',
    StockAlertBack: 'stock_alert_back',
    NewsletterConfirm: 'newsletter_confirm',
    FormReceipt: 'form_receipt',
    StaffLog: 'staff_log',
    StaffInvite: 'staff_invite',
    StaffPasswordReset: 'staff_password_reset',
    StaffEmailConfirm: 'staff_email_confirm',
    ShopFormNew: 'shop_form_new',
    ShopFormDoubtful: 'shop_form_doubtful',
    ShopFormNewsletter: 'shop_form_newsletter',
    ShopOrderNew: 'shop_order_new',
    ShopOrderCancelled: 'shop_order_cancelled',
    ShopOrderFailed: 'shop_order_failed',
    ShopOrderDue: 'shop_order_due',
    ShopRefundFailed: 'shop_refund_failed',
    ShopPaymentOutside: 'shop_payment_outside',
    ShopPaymentLate: 'shop_payment_late',
    ShopPaymentCheck: 'shop_payment_check',
    ShopStockLow: 'shop_stock_low',
    ShopStockOut: 'shop_stock_out',
    ShopStockBelow: 'shop_stock_below',
    ShopPointsFailed: 'shop_points_failed',
    ShopPointsSkipped: 'shop_points_skipped',
    ShopPointsShort: 'shop_points_short',
    ShopPointsNegative: 'shop_points_negative',
    ShopWelcomeTwice: 'shop_welcome_twice',
    ShopReviewNew: 'shop_review_new',
    ShopAccountNew: 'shop_account_new',
    ShopPasswordChanged: 'shop_password_changed',
    ShopStaffEmailChanged: 'shop_staff_email_changed',
    ShopEmailByHand: 'shop_email_by_hand',
    ShopPrivacyRequest: 'shop_privacy_request',
    ShopWithdrawal: 'shop_withdrawal',
    ShopOptOutFailed: 'shop_opt_out_failed',
    ShopSmsFailed: 'shop_sms_failed',
    ShopMessageFailed: 'shop_message_failed',
    ShopTelegram: 'shop_telegram',
    ShopSetupProblem: 'shop_setup_problem',
    ShopMailboxConfirm: 'shop_mailbox_confirm',
    ShopMailboxChanged: 'shop_mailbox_changed',
    ShopPaymentWayOn: 'shop_payment_way_on',
    ShopTechnical: 'shop_technical',
} as const;

export type MessageKind = (typeof MessageKind)[keyof typeof MessageKind];

export const AlertKind = {
    OrderNew: 'order_new',
    OrderCancelled: 'order_cancelled',
    OrderFailed: 'order_failed',
    OrderDue: 'order_due',
    OrderOverdue: 'order_overdue',
    RefundFailed: 'refund_failed',
    Chargeback: 'chargeback',
    OutsideRefund: 'outside_refund',
    LatePayment: 'late_payment',
    PaidOnlineAfterAll: 'paid_online_after_all',
    PaymentSentBack: 'payment_sent_back',
    PaymentCheck: 'payment_check',
    StockLow: 'stock_low',
    StockOut: 'stock_out',
    StockBelow: 'stock_below',
    PointsFailed: 'points_failed',
    PointsSkipped: 'points_skipped',
    PointsShort: 'points_short',
    PointsNegative: 'points_negative',
    WelcomeTwice: 'welcome_twice',
    RequestNew: 'request_new',
    ReviewNew: 'review_new',
    AccountNew: 'account_new',
    PasswordChanged: 'password_changed',
    StaffEmailChanged: 'staff_email_changed',
    EmailByHand: 'email_by_hand',
    PrivacyRequest: 'privacy_request',
    Withdrawal: 'withdrawal',
    OptOutFailed: 'opt_out_failed',
    SmsFailed: 'sms_failed',
    MessageFailed: 'message_failed',
    BotRemoved: 'bot_removed',
    BotBlocked: 'bot_blocked',
    BotPromoted: 'bot_promoted',
    ChatRenumbered: 'chat_renumbered',
    DishNoVat: 'dish_no_vat',
    PreorderNoLimit: 'preorder_no_limit',
    PublishRefused: 'publish_refused',
    KeysUnreadable: 'keys_unreadable',
    MailboxConfirm: 'mailbox_confirm',
    MailboxChanged: 'mailbox_changed',
    PaymentWayOn: 'payment_way_on',
    OrderingStillOff: 'ordering_still_off',
    ChoiceStockWrong: 'choice_stock_wrong',
    SearchRefreshRefused: 'search_refresh_refused',
    GoogleFailed: 'google_failed',
    FiguresDiffer: 'figures_differ',
    EraseFailed: 'erase_failed',
    JobFailed: 'job_failed',
} as const;

export type AlertKind = (typeof AlertKind)[keyof typeof AlertKind];

export const ReportKind = {
    Morning: 'morning',
    Evening: 'evening',
    GoogleDay: 'google_day',
    GoogleWeek: 'google_week',
    GoogleMonth: 'google_month',
} as const;

export type ReportKind = (typeof ReportKind)[keyof typeof ReportKind];

export const MessageChannel = {
    Email: 'email',
    Sms: 'sms',
    Telegram: 'telegram',
    Dashboard: 'dashboard',
} as const;

export type MessageChannel =
    (typeof MessageChannel)[keyof typeof MessageChannel];

export const MessageState = {
    Open: 'open',
    Sending: 'sending',
    Sent: 'sent',
    Failed: 'failed',
    NotNeeded: 'not_needed',
} as const;

export type MessageState = (typeof MessageState)[keyof typeof MessageState];

export const MessageResult = {
    NoAddress: 'no_address',
} as const;

export type MessageResult = (typeof MessageResult)[keyof typeof MessageResult];

export const ChatTopic = {
    Orders: 'orders',
    Alerts: 'alerts',
    Reports: 'reports',
    Forms: 'forms',
    Log: 'log',
} as const;

export type ChatTopic = (typeof ChatTopic)[keyof typeof ChatTopic];

export const ChatEvent = {
    Received: 'received',
    Preparing: 'preparing',
    Ready: 'ready',
    Cancelled: 'cancelled',
    PickedUp: 'picked_up',
} as const;

export type ChatEvent = (typeof ChatEvent)[keyof typeof ChatEvent];
