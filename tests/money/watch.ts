import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PAYMENTS_MODULE } from '@minomarkt/medusa/src/modules/payments/index';
import type { PaymentsService } from '@minomarkt/medusa/src/modules/payments/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import {
    subjectText,
    SubjectType,
} from '@minomarkt/medusa/src/workflows/messages/person-message';
import { AlertPlace } from '@minomarkt/medusa/src/workflows/messages/raise-alert';
import {
    type OrderMoney,
    readOrderMoney,
} from '@minomarkt/medusa/src/workflows/place/read-order-money';
import { ProblemCode } from '@minomarkt/shared/problems';
import type {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import type { OrderState } from '@minomarkt/shared/values/order';
import { RedisClient } from 'bun';
import { expect } from 'vitest';

import type { MoneyShop } from './shop.ts';
import { waitFor } from './together.ts';

const LONGEST_LOCK = 120_000;

const ofOrder = '"order_id" = ?';

const PAYMENTS_OF_ORDER = `from "mollie_payment" where ${ofOrder}`;

const TIMES_OF_ORDER = [
    ['mollie_payment', ['created_at'], ofOrder],
    ['refund_record', ['requested_at', 'tried_at', 'accepted_at'], ofOrder],
    ['order_record', ['updated_at', 'ended_at', 'hold_until'], ofOrder],
    ['order', ['updated_at'], '"id" = ?'],
    ['pickup_booking', ['hold_until', 'updated_at'], ofOrder],
    ['coupon_use', ['hold_until'], ofOrder],
    ['points_entry', ['hold_until'], ofOrder],
    ['order_change', ['created_at'], ofOrder],
    [
        'mollie_message',
        ['received_at'],
        `"mollie_id" in (select "mollie_id" ${PAYMENTS_OF_ORDER})`,
    ],
    [
        'refund',
        ['created_at', 'updated_at'],
        `"payment_id" in (select "payment_id" ${PAYMENTS_OF_ORDER})`,
    ],
] as const;

export async function letTimePass(
    { scope }: MoneyShop,
    orderId: string,
    minutes: number,
): Promise<void> {
    const database = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    for (const [table, columns, condition] of TIMES_OF_ORDER) {
        const changes = columns.map(
            (column) => `"${column}" = "${column}" - ? * interval '1 minute'`,
        );
        await database.raw(
            `update "${table}" set ${changes.join(', ')} where ${condition}`,
            [...columns.map(() => minutes), orderId],
        );
    }
}

export async function waitForFreeOrder(
    { started: { settings } }: MoneyShop,
    orderId: string,
): Promise<void> {
    const redis = new RedisClient(settings.REDIS_URL ?? '');
    try {
        await waitFor(
            'The free order',
            () => redis.exists(`medusa_lock:${orderId}`),
            (isHeld) => !isHeld,
            LONGEST_LOCK,
        );
    } finally {
        redis.close();
    }
}

export function readAlerts(
    { scope }: MoneyShop,
    orderId: string,
    kind: AlertKind,
) {
    const subject = subjectText({ id: orderId, type: SubjectType.Order });
    return scope.resolve<SystemService>(SYSTEM_MODULE).listMessages({
        key: { $like: `alert:${kind}:${orderId}%` },
        place: AlertPlace.Dashboard,
        subject: { $like: `${subject}%` },
    });
}

export function readMessages(
    { scope }: MoneyShop,
    orderId: string,
    kind: MessageKind,
) {
    return scope.resolve<SystemService>(SYSTEM_MODULE).listMessages({
        key: { $like: `order:${orderId}:${kind}%` },
        kind,
    });
}

export function waitForAlert(
    shop: MoneyShop,
    orderId: string,
    kind: AlertKind,
) {
    return waitFor(
        `One alert "${kind}"`,
        () => readAlerts(shop, orderId, kind),
        (alerts) => alerts.length === 1,
    );
}

export function waitForMessage(
    shop: MoneyShop,
    orderId: string,
    kind: MessageKind,
) {
    return waitFor(
        `One message "${kind}"`,
        () => readMessages(shop, orderId, kind),
        (messages) => messages.length === 1,
    );
}

export async function waitForMoney(
    shop: MoneyShop,
    orderId: string,
    isRight: (money: OrderMoney) => boolean,
): Promise<OrderMoney> {
    await waitFor(
        'The booked payment',
        () => readOrderMoney(shop.scope, orderId),
        isRight,
    );
    return shop.checkMoney(orderId);
}

export function readPayments({ scope }: MoneyShop, orderId: string) {
    return scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .listMolliePayments(
            { order_id: orderId },
            { order: { attempt: 'ASC' } },
        );
}

export function readRefunds({ scope }: MoneyShop, orderId: string) {
    return scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .listRefundRecords(
            { order_id: orderId },
            { order: { requested_at: 'ASC', id: 'ASC' } },
        );
}

export async function readStates({ scope }: MoneyShop, orderId: string) {
    const changes = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderStateChanges(
            { order_id: orderId },
            { order: { changed_at: 'ASC', id: 'ASC' } },
        );
    return changes.map(({ to_state }) => to_state);
}

export function changedMeanwhile(state: OrderState) {
    return {
        code: ProblemCode.ChangedMeanwhile,
        values: {
            at: expect.any(String) as unknown,
            person: null,
            start: null,
            state,
        },
    };
}
