import type { MailMessage, SmsMessage } from '../define.ts';
import {
    accountCreatedSetPassword,
} from './customers/account-created-set-password.tsx';
import { accountCreated } from './customers/account-created.tsx';
import { emailChangeConfirm } from './customers/email-change-confirm.tsx';
import { emailChangeNotice } from './customers/email-change-notice.tsx';
import { emailChanged } from './customers/email-changed.tsx';
import { emailConfirm } from './customers/email-confirm.tsx';
import { formReceipt } from './customers/form-receipt.tsx';
import { newsletterConfirm } from './customers/newsletter-confirm.tsx';
import { passwordChanged } from './customers/password-changed.tsx';
import { passwordReset } from './customers/password-reset.tsx';
import {
    privacyConfirmCopy,
    privacyConfirmErase,
} from './customers/privacy-confirm.tsx';
import { privacyCopyReady } from './customers/privacy-copy-ready.tsx';
import { privacyErased } from './customers/privacy-erased.tsx';
import { reviewRequest } from './customers/review-request.tsx';
import {
    signInLink,
    signInLinkCheckout,
    signInLinkNew,
    signInLinkStaff,
} from './customers/sign-in-link.tsx';
import {
    stockAlertBack,
    stockAlertConfirm,
    stockAlertConfirmed,
} from './customers/stock-alert.tsx';
import { orderCancelledShort } from './orders/order-cancelled-short.tsx';
import { orderCancelled } from './orders/order-cancelled.tsx';
import { orderConfirmed } from './orders/order-confirmed.tsx';
import { orderDetails } from './orders/order-details.tsx';
import { orderFinished } from './orders/order-finished.tsx';
import { orderNote } from './orders/order-note.tsx';
import { orderOnHold } from './orders/order-on-hold.tsx';
import { orderPartRefunded } from './orders/order-part-refunded.tsx';
import { orderReady } from './orders/order-ready.tsx';
import { orderReceivedShort } from './orders/order-received-short.tsx';
import { orderRefunded } from './orders/order-refunded.tsx';
import { orderReminder } from './orders/order-reminder.tsx';
import { orderUnpaid } from './orders/order-unpaid.tsx';
import { paymentFailed } from './orders/payment-failed.tsx';
import { paymentLink } from './orders/payment-link.tsx';
import { paymentReturned } from './orders/payment-returned.tsx';
import { receiptPartRefunded } from './orders/receipt-part-refunded.tsx';
import { receiptRefunded } from './orders/receipt-refunded.tsx';
import { receipt } from './orders/receipt.tsx';
import { withdrawalReceived } from './orders/withdrawal-received.tsx';
import { shopAccountNew } from './shop/shop-account-new.tsx';
import {
    shopEmailByHand,
    shopOptOutFailed,
    shopOrderDue,
    shopPaymentCheck,
    shopPaymentLate,
    shopPaymentOutside,
    shopPaymentWayOn,
    shopPointsFailed,
    shopPointsNegative,
    shopPointsShort,
    shopPointsSkipped,
    shopRefundFailed,
    shopSetupProblem,
    shopSmsFailed,
    shopTelegram,
    shopWelcomeTwice,
} from './shop/shop-alert.tsx';
import {
    shopFormDoubtful,
    shopFormNew,
    shopFormNewsletter,
} from './shop/shop-form.tsx';
import { shopMailboxChanged } from './shop/shop-mailbox-changed.tsx';
import { shopMailboxConfirm } from './shop/shop-mailbox-confirm.tsx';
import { shopMessageFailed } from './shop/shop-message-failed.tsx';
import {
    shopOrderCancelled,
    shopOrderFailed,
    shopOrderNew,
} from './shop/shop-order.tsx';
import { shopPasswordChanged } from './shop/shop-password-changed.tsx';
import { shopPrivacyRequest } from './shop/shop-privacy-request.tsx';
import { shopReviewNew } from './shop/shop-review-new.tsx';
import {
    shopStockBelow,
    shopStockLow,
    shopStockOut,
} from './shop/shop-stock.tsx';
import { shopTechnical } from './shop/shop-technical.tsx';
import { shopWithdrawal } from './shop/shop-withdrawal.tsx';
import { orderCancelledSms } from './sms/order-cancelled.ts';
import { orderConfirmedSms } from './sms/order-confirmed.ts';
import { orderDelayedSms } from './sms/order-delayed.ts';
import { orderNoteSms } from './sms/order-note.ts';
import { orderReadySms } from './sms/order-ready.ts';
import { staffEmailConfirm } from './staff/staff-email-confirm.tsx';
import { staffInvite } from './staff/staff-invite.tsx';
import { staffPasswordReset } from './staff/staff-password-reset.tsx';

export const messages: readonly (MailMessage | SmsMessage)[] = [
    orderCancelledShort,
    orderCancelled,
    orderConfirmed,
    orderDetails,
    orderFinished,
    orderNote,
    orderOnHold,
    orderPartRefunded,
    orderReady,
    orderReceivedShort,
    orderRefunded,
    orderReminder,
    orderUnpaid,
    paymentFailed,
    paymentLink,
    paymentReturned,
    receiptPartRefunded,
    receiptRefunded,
    receipt,
    withdrawalReceived,
    accountCreatedSetPassword,
    accountCreated,
    emailChangeConfirm,
    emailChangeNotice,
    emailChanged,
    emailConfirm,
    formReceipt,
    newsletterConfirm,
    passwordChanged,
    passwordReset,
    privacyConfirmCopy,
    privacyConfirmErase,
    privacyCopyReady,
    privacyErased,
    reviewRequest,
    signInLink,
    signInLinkCheckout,
    signInLinkNew,
    signInLinkStaff,
    stockAlertConfirm,
    stockAlertConfirmed,
    stockAlertBack,
    staffEmailConfirm,
    staffInvite,
    staffPasswordReset,
    orderCancelledSms,
    orderConfirmedSms,
    orderDelayedSms,
    orderNoteSms,
    orderReadySms,
    shopAccountNew,
    shopOrderDue,
    shopRefundFailed,
    shopPaymentOutside,
    shopPaymentLate,
    shopPaymentCheck,
    shopPointsFailed,
    shopPointsSkipped,
    shopPointsShort,
    shopPointsNegative,
    shopWelcomeTwice,
    shopEmailByHand,
    shopOptOutFailed,
    shopSmsFailed,
    shopPaymentWayOn,
    shopTelegram,
    shopSetupProblem,
    shopFormNew,
    shopFormDoubtful,
    shopFormNewsletter,
    shopMailboxChanged,
    shopMailboxConfirm,
    shopMessageFailed,
    shopOrderNew,
    shopOrderCancelled,
    shopOrderFailed,
    shopPasswordChanged,
    shopPrivacyRequest,
    shopReviewNew,
    shopStockLow,
    shopStockOut,
    shopStockBelow,
    shopTechnical,
    shopWithdrawal,
];
