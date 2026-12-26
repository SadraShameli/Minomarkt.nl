import type { ChatMessage } from '../define.ts';
import { accountNew } from './account.ts';
import {
    botBlocked,
    botPromoted,
    botRemoved,
    chatRenumbered,
} from './bot.ts';
import { chargeback } from './chargeback.ts';
import { dishNoVat, preorderNoLimit, publishRefused } from './dish-check.ts';
import { emailByHand } from './email-by-hand.ts';
import { generalAlerts } from './general.ts';
import { keysUnreadable } from './keys.ts';
import { latePayment } from './late-payment.ts';
import { messageFailed } from './message-failed.ts';
import { optOutFailed } from './opt-out-failed.ts';
import { orderDue } from './order-due.ts';
import { orderFailed } from './order-failed.ts';
import { orderOverdue } from './order-overdue.ts';
import { outsideRefund } from './outside-refund.ts';
import {
    paidOnlineAfterAll,
    paymentCheck,
    paymentSentBack,
} from './payment.ts';
import {
    pointsFailed,
    pointsNegative,
    pointsShort,
    pointsSkipped,
} from './points.ts';
import { refundFailed } from './refund-failed.ts';
import { reportMessages } from './report-message.ts';
import { requestNew } from './request.ts';
import { reviewNew } from './review.ts';
import { smsFailed } from './sms-failed.ts';
import { staffLog } from './staff-log.ts';
import { stockBelow, stockLow, stockOut } from './stock.ts';

export const chatMessages: readonly ChatMessage[] = [
    staffLog,
    orderFailed,
    orderDue,
    orderOverdue,
    refundFailed,
    chargeback,
    outsideRefund,
    latePayment,
    paidOnlineAfterAll,
    paymentSentBack,
    paymentCheck,
    stockLow,
    stockOut,
    stockBelow,
    dishNoVat,
    preorderNoLimit,
    publishRefused,
    pointsFailed,
    pointsSkipped,
    pointsShort,
    pointsNegative,
    smsFailed,
    accountNew,
    optOutFailed,
    emailByHand,
    requestNew,
    reviewNew,
    messageFailed,
    botRemoved,
    botBlocked,
    botPromoted,
    chatRenumbered,
    keysUnreadable,
    ...generalAlerts,
    ...reportMessages,
];
