import type { ChatMessage } from '../define.ts';
import { chargeback } from './chargeback.ts';
import { dishNoVat, preorderNoLimit } from './dish-check.ts';
import { generalAlerts } from './general.ts';
import { latePayment } from './late-payment.ts';
import { orderFailed } from './order-failed.ts';
import { outsideRefund } from './outside-refund.ts';
import {
    paidOnlineAfterAll,
    paymentCheck,
    paymentSentBack,
} from './payment.ts';
import { refundFailed } from './refund-failed.ts';
import { staffLog } from './staff-log.ts';
import { stockBelow, stockLow, stockOut } from './stock.ts';

export const chatMessages: readonly ChatMessage[] = [
    staffLog,
    orderFailed,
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
    ...generalAlerts,
];
