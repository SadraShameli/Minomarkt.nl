import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { JobState } from '@minomarkt/shared/values/order';

import { finish } from '../../../modules/printing/job-machine.ts';
import {
    changeLeasedJob,
    type ConnectorAnswer,
    type LeasedJobInput,
    readLease,
    type Result,
} from './lease.ts';

interface FinishInput extends LeasedJobInput {
    readonly message: string;
    readonly printerNumber: string;
    readonly state: JobState;
}

const finishStep = createStep(
    'finish-leased-job',
    async (
        { message, printerNumber, state, ...lease }: FinishInput,
        { container },
    ) => {
        const { conflict } = await changeLeasedJob(container, lease, (job) =>
            finish(job, { message, now: new Date(), printerNumber, state }),
        );
        const answer: ConnectorAnswer = { conflict };
        return new StepResponse(answer);
    },
);

export const finishPrintJob = createWorkflow(
    'finish-print-job',
    (input: WorkflowData<FinishInput>) =>
        new WorkflowResponse(finishStep(input)),
);

export async function finishLeasedJob(
    scope: MedusaContainer,
    stationId: string,
    { message, printerJobId, status, ...asked }: Result,
): Promise<ConnectorAnswer> {
    const { result } = await finishPrintJob(scope).run({
        input: {
            ...(await readLease(scope, stationId, asked)),
            message,
            printerNumber: printerJobId,
            state: status,
        },
    });
    return result;
}
