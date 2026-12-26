import type {
    MedusaContainer,
    WorkflowTransaction,
} from '@medusajs/framework/types';
import { RefundStatus } from '@medusajs/framework/utils';
import { StepResponse } from '@medusajs/framework/workflows-sdk';
import { refundPaymentWorkflow } from '@medusajs/medusa/core-flows';
import {
    AmountRowKind,
    RefundPurpose,
    RefundState,
} from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import { readRows, rowsOfSource } from '../place/write-amount-rows.ts';
import { bookRefund } from '../refunds/book-refund.ts';
import type { RefundRow } from '../refunds/refund-shares.ts';

const RefundsOfPayment = z.object({
    refunds: z.array(
        z.object({
            idempotency_key: z.string().nullish(),
            status: z.string(),
        }),
    ),
});

const OPEN_STATES: readonly RefundState[] = [
    RefundState.Requested,
    RefundState.Waiting,
];

async function isToBook(
    scope: MedusaContainer,
    refund: RefundRow,
): Promise<boolean> {
    if (OPEN_STATES.includes(refund.state)) {
        return true;
    }
    if (
        refund.state === RefundState.Failed ||
        refund.purpose === RefundPurpose.Difference
    ) {
        return false;
    }
    const rows = await readRows(scope, refund.order_id);
    return rowsOfSource(rows, AmountRowKind.Refund, refund.id).length === 0;
}

async function takeBookingsBack(
    scope: MedusaContainer,
    booked: readonly WorkflowTransaction[],
): Promise<void> {
    for (const transaction of booked.toReversed()) {
        await bookRefund(scope).cancel({ transaction });
    }
}

refundPaymentWorkflow.hooks.paymentRefunded(
    async ({ payment }, { container }) => {
        const keys = RefundsOfPayment.parse(payment).refunds.flatMap(
            ({ idempotency_key: key, status }) =>
                key && status === RefundStatus.SUCCEEDED ? [key] : [],
        );
        const refunds = await container
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listRefundRecords(
                { key: keys },
                { order: { requested_at: 'ASC' } },
            );
        const booked: WorkflowTransaction[] = [];
        try {
            for (const refund of refunds) {
                if (await isToBook(container, refund)) {
                    const { transaction } = await bookRefund(container).run({
                        input: { refundId: refund.id },
                    });
                    booked.push(transaction);
                }
            }
        } catch (error) {
            await takeBookingsBack(container, booked);
            throw error;
        }
        return new StepResponse(undefined, booked);
    },
    async (booked, { container }) => {
        await takeBookingsBack(container, booked ?? []);
    },
);
