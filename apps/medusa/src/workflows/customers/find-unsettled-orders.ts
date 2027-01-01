import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { PaymentOutcome } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { LEDGER_MODULE } from '~/modules/ledger/index';
import type { LedgerService } from '~/modules/ledger/service';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { POINTS_MODULE } from '~/modules/points/index';
import type { PointsService } from '~/modules/points/service';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { readSettings } from '~/modules/system/settings/read';
import { findStopped } from '~/workflows/orders/find-stopped';
import {
    isSettled,
    readPosition,
    readTarget,
} from '~/workflows/orders/order-points';
import {
    accountOf,
    amountsForPoints,
    OrderWithCustomer,
} from '~/workflows/orders/read-order-points';

import { causeOfCheck } from './check-order-points';

const OrdersWithCustomer = z.array(
    OrderWithCustomer.extend({ id: z.string() }),
);

async function readAccounts(
    scope: MedusaContainer,
    orderIds: string[],
): Promise<Map<string, string | null>> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order',
            fields: ['id', 'customer_id', 'customer.has_account'],
            filters: { id: orderIds },
        });
    return new Map(
        OrdersWithCustomer.parse(data).map((order) => [
            order.id,
            accountOf(order),
        ]),
    );
}

async function readLastRules(scope: MedusaContainer): Promise<Date | null> {
    const [version] = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listSettingVersions(
            { group: SettingGroup.Points },
            { order: { time: 'DESC' }, select: ['id', 'time'], take: 1 },
        );
    return version?.time ?? null;
}

async function findWrongPoints(
    scope: MedusaContainer,
    orderIds: string[],
): Promise<string[]> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const [accounts, records] = await Promise.all([
        readAccounts(scope, orderIds),
        orders.listOrderRecords(
            { order_id: orderIds },
            { select: ['id', 'order_id', 'picked_up_at', 'state'] },
        ),
    ]);
    const recordOf = new Map(records.map((row) => [row.order_id, row]));
    const guests = new Set(
        orderIds.filter((id) => accounts.get(id) === null && recordOf.has(id)),
    );
    const toJudge = orderIds.filter((id) => !guests.has(id));
    if (toJudge.length === 0) {
        return [];
    }
    const ofOrders = { order_id: toJudge };
    const [lines, ledger, booked, entries, lastRules, settings] =
        await Promise.all([
            orders.listOrderLineAmounts(ofOrders),
            scope
                .resolve<LedgerService>(LEDGER_MODULE)
                .listAmountRows(ofOrders),
            scope
                .resolve<PaymentsService>(PAYMENTS_MODULE)
                .listMolliePayments(
                    { ...ofOrders, outcome: PaymentOutcome.Booked },
                    { select: ['id', 'order_id'] },
                ),
            scope
                .resolve<PointsService>(POINTS_MODULE)
                .listPointsEntries(ofOrders, {
                    order: { created_at: 'ASC', id: 'ASC' },
                }),
            readLastRules(scope),
            readSettings(SettingGroup.Points),
        ]);
    const linesOf = Map.groupBy(lines, (row) => row.order_id);
    const ledgerOf = Map.groupBy(ledger, (row) => row.order_id);
    const entriesOf = Map.groupBy(entries, (row) => row.order_id);
    const paidOnline = new Set(booked.map((row) => row.order_id));
    return toJudge.filter((orderId) => {
        const customerId = accounts.get(orderId);
        const record = recordOf.get(orderId);
        if (!customerId || !record) {
            return true;
        }
        const { picked_up_at: pickedUpAt, state } = record;
        const ofOrder = entriesOf.get(orderId) ?? [];
        const position = readPosition(
            ofOrder.filter((entry) => entry.customer_id === customerId),
        );
        const cause = causeOfCheck(state, {
            hasPending: readPosition(ofOrder).pending > 0,
            rulesChangedSince:
                pickedUpAt !== null &&
                lastRules !== null &&
                lastRules > pickedUpAt,
        });
        const target = readTarget(
            {
                ...amountsForPoints(
                    linesOf.get(orderId) ?? [],
                    ledgerOf.get(orderId) ?? [],
                ),
                cause,
                isPaidOnline: paidOnline.has(orderId),
                settings,
                state,
            },
            position,
        );
        return !isSettled(position, target);
    });
}

export async function findUnsettledOrders(
    scope: MedusaContainer,
    group: readonly string[],
): Promise<string[]> {
    const orderIds = [...group];
    const found = await Promise.all([
        findWrongPoints(scope, orderIds),
        findStopped(scope, orderIds),
    ]);
    const unsettled = new Set(found.flat());
    return orderIds.filter((orderId) => unsettled.has(orderId));
}
