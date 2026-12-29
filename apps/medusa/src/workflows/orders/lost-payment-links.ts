import type { MedusaContainer } from '@medusajs/framework/types';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { max, subDays, subMinutes } from 'date-fns';

import { doEachTogether } from '~/lib/do-each';
import type { OrderRow } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { isFromThisShop, readMailStart } from '~/workflows/messages/mail-start';
import { subjectText, SubjectType } from '~/workflows/messages/person-message';
import { readAttempts } from '~/workflows/payments/attempts';

import { queuePaymentLink, startByLink } from './queue-payment-link';

const DAYS_BACK = 7;
const MINUTES_TO_ENTER = 5;

function subjectOfOrder({ order_id: id }: OrderRow): string {
    return subjectText({ id, type: SubjectType.Order });
}

async function readEnteredOrders(scope: MedusaContainer): Promise<OrderRow[]> {
    const now = new Date();
    const since = subDays(now, DAYS_BACK);
    const start = await readMailStart(scope, since, MessageKind.PaymentLink);
    if (start === null) {
        return [];
    }
    const orders = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({
            channel: Channel.Dashboard,
            placed_at: {
                $gte: max([since, start]),
                $lte: subMinutes(now, MINUTES_TO_ENTER),
            },
            state: OrderState.WaitingForPayment,
            way_to_pay: WayToPay.Online,
        });
    return orders.filter(({ created_at, placed_at }) =>
        isFromThisShop(created_at, placed_at),
    );
}

async function findOrdersWithoutLink(
    scope: MedusaContainer,
): Promise<string[]> {
    const orders = await readEnteredOrders(scope);
    if (orders.length === 0) {
        return [];
    }
    const messages = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages(
            {
                kind: MessageKind.PaymentLink,
                subject: orders.map(subjectOfOrder),
            },
            { select: ['subject'] },
        );
    const told = new Set(messages.map(({ subject }) => subject));
    return orders
        .filter((order) => !told.has(subjectOfOrder(order)))
        .map(({ order_id: orderId }) => orderId);
}

async function sendLink(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    if ((await readAttempts(scope, orderId)).length === 0) {
        await startByLink(scope, {
            actor: { kind: ActorKind.System },
            channel: Channel.Dashboard,
            key: `lost-link:${orderId}`,
            method: null,
            orderId,
        });
    }
    const first = (await readAttempts(scope, orderId)).at(-1);
    if (first !== undefined) {
        await queuePaymentLink(scope).run({
            input: { attemptId: first.id, isChange: false, orderId },
        });
    }
}

export async function sendLostPaymentLinks(
    scope: MedusaContainer,
): Promise<number> {
    return doEachTogether(await findOrdersWithoutLink(scope), (orderId) =>
        sendLink(scope, orderId),
    );
}
