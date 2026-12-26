import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    OrderState,
    PointsExpiry,
    PointsKind,
} from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { captureException } from '@sentry/bun';
import { subDays } from 'date-fns';

import { SmallLock, underSmallLock } from '../../lib/locks.ts';
import { readProblem } from '../../lib/problem.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import { POINTS_MODULE } from '../../modules/points/index.ts';
import type { PointsService } from '../../modules/points/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { raiseAlertAlone } from '../messages/raise-alert.ts';
import { checkOrderPoints } from './check-order-points.ts';
import { readCustomersWithPoints } from './read/points-balances.ts';

const DAYS_TO_CHECK = 7;

export interface ExpirePointsInput {
    readonly at: Moment;
    readonly customerId: string;
}

export interface NightOfPoints {
    readonly customers: number;
    readonly customersFailed: number;
    readonly orders: number;
    readonly ordersFailed: number;
}

function keyOf({ at, customerId }: ExpirePointsInput): string {
    return `expire:${customerId}:${dayOf(new Date(at))}`;
}

const expireStep = createStep(
    'expire-points-of-customer',
    async (input: ExpirePointsInput, { container }) => {
        const { at, customerId } = input;
        const key = keyOf(input);
        const points = container.resolve<PointsService>(POINTS_MODULE);
        const [known] = await points.listPointsEntries({ key }, { take: 1 });
        if (known) {
            return new StepResponse({ customerId }, null);
        }
        await points.expire(container, {
            at: new Date(at),
            customerId,
            expiry: await readSettings(SettingGroup.Points),
            key,
        });
        return new StepResponse({ customerId }, { customerId, key });
    },
    async (booked, { container }) => {
        if (!booked) {
            return;
        }
        const points = container.resolve<PointsService>(POINTS_MODULE);
        await underSmallLock(
            container,
            SmallLock.points(booked.customerId),
            async () => {
                const entries = await points.listPointsEntries({
                    key: booked.key,
                });
                await points.deletePointsEntries(entries.map(({ id }) => id));
            },
        );
    },
);

export const expirePoints = createWorkflow(
    'expire-points',
    (input: WorkflowData<ExpirePointsInput>) =>
        new WorkflowResponse(expireStep(input)),
);

async function readChangedOrders(
    scope: MedusaContainer,
    since: Date,
): Promise<string[]> {
    const changed = { $gte: since };
    const [records, refunds] = await Promise.all([
        scope.resolve<OrdersService>(ORDERS_MODULE).listOrderRecords(
            {
                $or: [
                    { placed_at: changed },
                    { received_at: changed },
                    { picked_up_at: changed },
                    { ended_at: changed },
                ],
                state: { $ne: OrderState.WaitingForPayment },
            },
            { select: ['id', 'order_id'] },
        ),
        scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listRefundRecords(
                { updated_at: changed },
                { select: ['id', 'order_id'] },
            ),
    ]);
    return [
        ...new Set([...records, ...refunds].map((row) => row.order_id)),
    ].toSorted();
}

async function alertAboutCustomer(
    scope: MedusaContainer,
    customerId: string,
    at: Moment,
): Promise<void> {
    const [entry] = await scope
        .resolve<PointsService>(POINTS_MODULE)
        .listPointsEntries(
            { customer_id: customerId, order_id: { $ne: null } },
            { order: { created_at: 'DESC', id: 'DESC' }, take: 1 },
        );
    const [record] = entry?.order_id
        ? await scope
              .resolve<OrdersService>(ORDERS_MODULE)
              .listOrderRecords({ order_id: entry.order_id }, { take: 1 })
        : [];
    if (!record) {
        return;
    }
    await raiseAlertAlone(scope).run({
        input: {
            kind: AlertKind.PointsFailed,
            subject: {
                event: dayOf(new Date(at)),
                id: customerId,
                type: 'customer',
            },
            values: {
                booking: PointsKind.Expired,
                number: String(record.visible_number),
                orderId: record.order_id,
            },
        },
    });
}

async function countFaults<Item>(
    items: readonly Item[],
    work: (item: Item) => Promise<unknown>,
    onFault: (item: Item, cause: unknown) => Promise<void>,
): Promise<number> {
    let faults = 0;
    for (const item of items) {
        try {
            await work(item);
        } catch (cause) {
            faults += 1;
            await onFault(item, cause);
        }
    }
    return faults;
}

function isBusy(cause: unknown): boolean {
    return readProblem(cause)?.code === ProblemCode.Busy;
}

function report(text: string, cause: unknown): void {
    if (!isBusy(cause)) {
        captureException(new Error(text, { cause }));
    }
}

export async function expireAllPoints(
    scope: MedusaContainer,
    now: Date = new Date(),
): Promise<NightOfPoints> {
    const at = now.toISOString();
    const orders = await readChangedOrders(scope, subDays(now, DAYS_TO_CHECK));
    const ordersFailed = await countFaults(
        orders,
        (orderId) => checkOrderPoints(scope).run({ input: { orderId } }),
        async (_, cause) =>
            report('The points of an order were not checked', cause),
    );
    const { enabled, expiry } = await readSettings(SettingGroup.Points, {
        fresh: true,
    });
    const customers =
        enabled && expiry !== PointsExpiry.Never
            ? await readCustomersWithPoints(scope)
            : [];
    const customersFailed = await countFaults(
        customers,
        (customerId) =>
            expirePoints(scope).run({ input: { at, customerId } }),
        async (customerId, cause) => {
            report('The points of a customer did not expire', cause);
            if (isBusy(cause)) {
                return;
            }
            try {
                await alertAboutCustomer(scope, customerId, at);
            } catch (fault) {
                report('The alert about points was not queued', fault);
            }
        },
    );
    return {
        customers: customers.length,
        customersFailed,
        orders: orders.length,
        ordersFailed,
    };
}
