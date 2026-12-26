import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { VisitorNumber } from '@minomarkt/shared/shapes/refusals';

import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { inBatches, ONE_BATCH } from '../running/clean-up/batches.ts';

export interface RefuseMeasuringInput {
    readonly clientId: string;
}

export async function forgetVisitorNumber(
    scope: MedusaContainer,
    clientId: string,
): Promise<void> {
    if (!VisitorNumber.safeParse(clientId).success) {
        return;
    }
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    await inBatches(
        () => orders.listOrderRecords({ measuring: { clientId } }, ONE_BATCH),
        (ids) =>
            orders.updateOrderRecords({
                data: { measuring: null },
                selector: { id: ids },
            }),
    );
}

const forgetVisitorNumberStep = createStep(
    'forget-visitor-number',
    async ({ clientId }: RefuseMeasuringInput, { container }) => {
        await forgetVisitorNumber(container, clientId);
        return new StepResponse({ received: true } as const);
    },
);

export const refuseMeasuring = createWorkflow(
    'refuse-measuring',
    (input: WorkflowData<RefuseMeasuringInput>) =>
        new WorkflowResponse(forgetVisitorNumberStep(input)),
);
