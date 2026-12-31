import type { MedusaContainer } from '@medusajs/framework/types';
import type { Locale } from '@minomarkt/shared/values/locale';

import { contactLanguage } from '~/modules/orders/contact-language';
import { isSmsOn } from '~/modules/system/settings/services-on';
import type { Usable } from '~/workflows/messages/channels';
import { readUsable } from '~/workflows/messages/person-message';
import { orderAddresses } from '~/workflows/orders/order-addresses';
import { asCustomerRead } from '~/workflows/orders/read/as-customer-read';
import {
    type CustomerOrder,
    readCustomerOrder,
} from '~/workflows/orders/read/customer-order';
import { readOrderRecord } from '~/workflows/place/change-state';
import { readOrderMoney } from '~/workflows/place/read-order-money';

import { readRefundsOfSale } from './queue-refund-message';
import { type RefundMessage, refundMessage } from './refund-message';

export interface OrderFacts {
    readonly language: Locale;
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
    const [record, dutch, refund, smsEnabled] = await Promise.all([
        readOrderRecord(scope, orderId),
        readCustomerOrder(scope, orderId),
        readLastRefund(scope, orderId),
        isSmsOn(),
    ]);
    const language = contactLanguage(record);
    const order = await asCustomerRead(scope, orderId, dutch, language);
    return {
        language,
        order,
        payAddress: orderAddresses(order.number, record.access_key).payAddress,
        refund,
        smsEnabled,
        usable: await readUsable(scope, order.contact),
    };
}
