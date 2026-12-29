import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';

import { doEachTogether } from '~/lib/do-each';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { withWholeOrder } from '~/workflows/orders/whole-order';
import {
    giveBackStock,
    type RefundedStock,
} from '~/workflows/stock/dish-stock';

const returnRefundedStock = createWorkflow(
    'return-refunded-stock',
    (input: WorkflowData<RefundedStock>) =>
        new WorkflowResponse(
            withWholeOrder(input.orderId, () => {
                giveBackStock(input);
                return input.refundId;
            }),
        ),
);

export async function repairRefundedStock(
    scope: MedusaContainer,
    settled: Date,
): Promise<number> {
    const refunds = await scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .listRefundRecords(
            {
                requested_at: { $lte: settled },
                stock_back: { $ne: null },
                stock_back_at: null,
            },
            { select: ['id', 'order_id'], take: null },
        );
    return doEachTogether(refunds, ({ id: refundId, order_id: orderId }) =>
        returnRefundedStock(scope).run({ input: { orderId, refundId } }),
    );
}
