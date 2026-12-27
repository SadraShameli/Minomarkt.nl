import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { PaymentState } from '@minomarkt/shared/values/order';

import {
    type AttemptRow,
    closeOneAttempt,
    isOpenAttempt,
    readAttempts,
} from './attempts.ts';

export interface ClosedAttempts {
    readonly closedIds: readonly string[];
    readonly paidId: string | null;
}

export const closeAttempt = createStep(
    { name: 'close-attempt', maxRetries: 0 },
    async ({ orderId }: { orderId: string }, { container }) => {
        const open = (await readAttempts(container, orderId)).filter(
            isOpenAttempt,
        );
        const closed: AttemptRow[] = [];
        for (const attempt of open) {
            closed.push(await closeOneAttempt(container, attempt));
        }
        const answer: ClosedAttempts = {
            closedIds: closed.map(({ id }) => id),
            paidId:
                closed.find(({ state }) => state === PaymentState.Paid)?.id ??
                null,
        };
        return new StepResponse(answer);
    },
);
