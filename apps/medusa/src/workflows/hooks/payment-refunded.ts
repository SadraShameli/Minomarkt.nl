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
import { OPEN_REFUNDS } from '@minomarkt/shared/values/order-steps';
import { z } from 'zod';

import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { readRows, rowsOfSource } from '~/workflows/place/write-amount-rows';
import { bookRefund, takeBookingsBack } from '~/workflows/refunds/book-refund';
import type { RefundRow } from '~/workflows/refunds/refund-shares';

const RefundsOfPayment = z.object({
    refunds: z.array(
        z.object({
            idempotency_key: z.string().nullish(),
            status: z.enum(RefundStatus),
        }),
    ),
});

async function isToBook(
    scope: MedusaContainer,
    refund: RefundRow,
): Promise<boolean> {
    if (OPEN_REFUNDS.includes(refund.state)) {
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
                if (!(await isToBook(container, refund))) {
                    continue;
                }
                const { transaction } = await bookRefund(container).run({
                    input: { refundId: refund.id },
                });
                booked.push(transaction);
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
