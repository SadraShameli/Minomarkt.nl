import type { MedusaContainer } from '@medusajs/framework/types';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { readRecord } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import type { Usable } from '../messages/channels.ts';
import { readUsable } from '../messages/person-message.ts';
import { orderAddresses } from '../orders/order-addresses.ts';
import {
    type CustomerOrder,
    readCustomerOrder,
} from '../orders/read/customer-order.ts';
import { readOrderMoney } from '../place/read-order-money.ts';
import { readRefundsOfSale } from './queue-refund-message.ts';
import { type RefundMessage, refundMessage } from './refund-message.ts';

export interface OrderFacts {
    readonly order: CustomerOrder;
    readonly payAddress: string;
    readonly refund: RefundMessage | null;
    readonly smsEnabled: boolean;
    readonly usable: Usable;
}

async function readLastRefund(
    scope: MedusaContainer,
    orderId: string,
): Promise<RefundMessage | null> {
    const [refunds, money] = await Promise.all([
        readRefundsOfSale(scope, orderId),
        readOrderMoney(scope, orderId),
    ]);
    const newestFirst = refunds.toSorted(
        (one, other) =>
            other.requested_at.getTime() - one.requested_at.getTime(),
    );
    for (const { id } of newestFirst) {
        const message = refundMessage(refunds, id, money);
        if (message !== null) {
            return message;
        }
    }
    return null;
}

export async function readOrderFacts(
    scope: MedusaContainer,
    orderId: string,
): Promise<OrderFacts> {
    const record = await readRecord(
        scope.resolve<OrdersService>(ORDERS_MODULE),
        orderId,
    );
    const [order, refund, { smsEnabled }] = await Promise.all([
        readCustomerOrder(scope, orderId),
        readLastRefund(scope, orderId),
        readSettings(SettingGroup.Keys),
    ]);
    return {
        order,
        payAddress: orderAddresses(order.number, record.access_key).payAddress,
        refund,
        smsEnabled,
        usable: await readUsable(scope, order.contact),
    };
}
