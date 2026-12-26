import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { CodeInput } from '@minomarkt/shared/shapes/answers';

import { throwProblem } from '../../lib/problem.ts';
import {
    findAlert,
    peopleOf,
    requireStockAlerts,
    underAddressLock,
} from './open-alert.ts';
import { readStopCode } from './stop-code.ts';

const stopStep = createStep(
    'stop-stock-alert-of-link',
    async ({ code }: CodeInput, { container }) => {
        await requireStockAlerts();
        const id = readStopCode(code);
        const alert = id === null ? null : await findAlert(container, id);
        if (alert === null) {
            return throwProblem(ProblemCode.LinkUnknown, {});
        }
        const stopped = await underAddressLock(
            container,
            alert.email,
            async () => {
                const present = await findAlert(container, alert.id);
                if (present === null || present.stopped_at !== null) {
                    return null;
                }
                await peopleOf(container).updateStockAlerts({
                    id: alert.id,
                    stopped_at: new Date(),
                });
                return alert.id;
            },
        );
        return new StepResponse(stopped, stopped);
    },
    async (id, { container }) => {
        if (id) {
            await peopleOf(container).updateStockAlerts({
                id,
                stopped_at: null,
            });
        }
    },
);

export const stopStockAlert = createWorkflow(
    'stop-stock-alert',
    (input: WorkflowData<CodeInput>) => new WorkflowResponse(stopStep(input)),
);
