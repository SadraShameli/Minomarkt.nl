import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState, RefundState } from '@minomarkt/shared/values/order';

import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { SubjectType } from '~/workflows/messages/person-message';
import { queueMessage } from '~/workflows/messages/queue-message';
import { readAttempts } from '~/workflows/payments/attempts';
import type { StoppedWork } from '~/workflows/payments/sync-payments';
import { readOrderRecord } from '~/workflows/place/change-state';
import { readOrderMoney } from '~/workflows/place/read-order-money';
import {
    sendSavedRefunds,
    type SentRefund,
} from '~/workflows/refunds/send-refund';

import { decideSettlement, Settlement } from './book-difference';
import {
    closeChange,
    findChange,
    findOrdersWithStoppedChange,
    type OpenChange,
    readStoppedChanges,
} from './open-change';
import { readMessageOrder } from './order-messages';
import { queuePaymentLink, startByLink } from './queue-payment-link';
import { finishStoppedWork } from './whole-order';

interface OfOrder {
    readonly orderId: string;
}

export interface SettledDifference {
    readonly payAddress: string | null;
    readonly refunds: readonly SentRefund[];
}

const NOTHING_TO_SETTLE: SettledDifference = { payAddress: null, refunds: [] };

const STILL_TO_PAY: ReadonlySet<OrderState> = new Set([
    OrderState.WaitingForPayment,
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
]);

const readChangedOrder = createStep(
    'read-changed-order',
    async ({ orderId }: OfOrder, { container }) =>
        new StepResponse(await readMessageOrder(container, orderId)),
);

const queueOrderDetails = createWorkflow(
    'queue-order-details',
    (input: WorkflowData<OfOrder & { readonly changeId: string }>) => {
        const order = readChangedOrder(input);
        const queued = queueMessage(
            transform({ input, order }, (given) => ({
                byHand: true,
                key: [
                    'order',
                    given.input.orderId,
                    MessageKind.OrderDetails,
                    given.input.changeId,
                ].join(':'),
                kind: MessageKind.OrderDetails,
                language: given.order.shop.language,
                subject: { type: SubjectType.Order, id: given.input.orderId },
                values: { order: given.order.customer },
            })),
        );
        return new WorkflowResponse(queued);
    },
);

async function payOnline(
    scope: MedusaContainer,
    { asked: { actor, channel, key }, orderId }: OpenChange,
): Promise<string | null> {
    const payAddress = await startByLink(scope, {
        actor,
        channel,
        key,
        method: null,
        orderId,
    });
    const [newest] = await readAttempts(scope, orderId);
    if (newest !== undefined) {
        await queuePaymentLink(scope).run({
            input: { attemptId: newest.id, isChange: true, orderId },
        });
    }
    return payAddress;
}

async function mustPayOnline(
    scope: MedusaContainer,
    { orderId, way }: OpenChange,
): Promise<boolean> {
    const [{ state }, money] = await Promise.all([
        readOrderRecord(scope, orderId),
        readOrderMoney(scope, orderId),
    ]);
    return (
        STILL_TO_PAY.has(state) &&
        decideSettlement(state, money, way).settlement === Settlement.PayOnline
    );
}

async function readUnsentRefunds(
    scope: MedusaContainer,
    { changeId, orderId }: OpenChange,
): Promise<string[]> {
    const refunds = await scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .listRefundRecords(
            {
                change_id: changeId,
                order_id: orderId,
                state: RefundState.Requested,
                tried_at: null,
            },
            { select: ['id'] },
        );
    return refunds.map(({ id }) => id);
}

export async function settleDifference(
    scope: MedusaContainer,
    orderId: string,
    changeId: string,
): Promise<SettledDifference> {
    const change = await findChange(scope, orderId, changeId);
    if (change === null) {
        return NOTHING_TO_SETTLE;
    }
    const refunds = await sendSavedRefunds(
        scope,
        await readUnsentRefunds(scope, change),
    );
    const payAddress = (await mustPayOnline(scope, change))
        ? await payOnline(scope, change)
        : null;
    if (change.asked.tellCustomer) {
        await queueOrderDetails(scope).run({ input: { changeId, orderId } });
    }
    await closeChange(scope, changeId);
    return { payAddress, refunds };
}

export async function finishStoppedChange(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    if ((await readStoppedChanges(scope, orderId)).length === 0) {
        return;
    }
    await finishStoppedWork(scope).run({ input: { orderId } });
    for (const { id } of await readStoppedChanges(scope, orderId)) {
        await settleDifference(scope, orderId, id);
    }
}

export const stoppedChange: StoppedWork = {
    find: findOrdersWithStoppedChange,
    finish: finishStoppedChange,
};
