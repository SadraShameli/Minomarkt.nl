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

import { SubjectType } from '../messages/person-message.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { readAttempts } from '../payments/attempts.ts';
import type { StoppedWork } from '../payments/sync-payments.ts';
import { readOrderRecord } from '../place/change-state.ts';
import { readOrderMoney } from '../place/read-order-money.ts';
import { sendSavedRefunds, type SentRefund } from '../refunds/send-refund.ts';
import { decideSettlement, Settlement } from './book-difference.ts';
import {
    closeChange,
    findChange,
    findOrdersWithStoppedChange,
    type OpenChange,
    readStoppedChanges,
} from './open-change.ts';
import { readMessageOrder } from './order-messages.ts';
import { queuePaymentLink, startByLink } from './queue-payment-link.ts';
import { finishStoppedWork } from './whole-order.ts';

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
