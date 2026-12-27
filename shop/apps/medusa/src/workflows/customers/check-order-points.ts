import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { OrderState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { type OrderRow, readRecord } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { POINTS_MODULE } from '../../modules/points/index.ts';
import {
    PointsCause,
    type PointsService,
} from '../../modules/points/service.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import { readPosition, settleOrderPoints } from '../orders/order-points.ts';
import { readOrderPoints } from '../orders/read-order-points.ts';
import { withWholeOrder } from '../orders/whole-order.ts';

const CAUSE_OF_STATE: Readonly<Record<OrderState, PointsCause>> = {
    [OrderState.WaitingForPayment]: PointsCause.Checkout,
    [OrderState.PaymentExpired]: PointsCause.PaymentExpired,
    [OrderState.Received]: PointsCause.Received,
    [OrderState.Preparing]: PointsCause.Received,
    [OrderState.Ready]: PointsCause.Received,
    [OrderState.PickedUp]: PointsCause.PickedUp,
    [OrderState.NotPickedUp]: PointsCause.NotPickedUp,
    [OrderState.CancelRequested]: PointsCause.Cancelled,
    [OrderState.Cancelled]: PointsCause.Cancelled,
};

export function causeOfCheck(
    state: OrderState,
    { hasPending, rulesChangedSince }: {
        readonly hasPending: boolean;
        readonly rulesChangedSince: boolean;
    },
): PointsCause {
    return state === OrderState.PickedUp && rulesChangedSince && !hasPending
        ? PointsCause.Refunded
        : CAUSE_OF_STATE[state];
}

async function haveRulesChangedSince(
    scope: MedusaContainer,
    { picked_up_at: pickedUpAt }: OrderRow,
): Promise<boolean> {
    if (pickedUpAt === null) {
        return false;
    }
    const [version] = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listSettingVersions(
            { group: SettingGroup.Points, time: { $gt: pickedUpAt } },
            { select: ['id'], take: 1 },
        );
    return version !== undefined;
}

const readPointsToCheck = createStep(
    'read-points-to-check',
    async (orderId: string, { container }) => {
        const [record, entries] = await Promise.all([
            readRecord(
                container.resolve<OrdersService>(ORDERS_MODULE),
                orderId,
            ),
            container
                .resolve<PointsService>(POINTS_MODULE)
                .listPointsEntries({ order_id: orderId }),
        ]);
        const cause = causeOfCheck(record.state, {
            hasPending: readPosition(entries).pending > 0,
            rulesChangedSince: await haveRulesChangedSince(container, record),
        });
        return new StepResponse(
            await readOrderPoints(container, orderId, cause),
        );
    },
);

export const checkOrderPoints = createWorkflow(
    'check-order-points',
    ({ orderId }: WorkflowData<{ readonly orderId: string }>) =>
        new WorkflowResponse(
            withWholeOrder(orderId, () =>
                settleOrderPoints(readPointsToCheck(orderId)),
            ),
        ),
);
