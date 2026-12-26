import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';

import { extend } from '../../../modules/printing/job-machine.ts';
import { printingOf } from '../print-settings.ts';
import {
    changeLeasedJob,
    type ConnectorAnswer,
    type Lease,
    type LeasedJobInput,
    readLease,
} from './lease.ts';

const extendStep = createStep(
    'extend-leased-job',
    async (lease: LeasedJobInput, { container }) => {
        const { conflict } = await changeLeasedJob(container, lease, (job) =>
            extend(job, new Date()),
        );
        const answer: ConnectorAnswer = { conflict };
        return new StepResponse(answer);
    },
);

export const stationHeartbeat = createWorkflow(
    'station-heartbeat',
    (input: WorkflowData<LeasedJobInput>) =>
        new WorkflowResponse(extendStep(input)),
);

export async function noteHeartbeat(
    scope: MedusaContainer,
    stationId: string,
    message: string,
    asked: Lease | null,
): Promise<ConnectorAnswer> {
    await printingOf(scope).noteStationSeen(stationId, new Date(), message);
    if (asked === null) {
        return { conflict: null };
    }
    const { result } = await stationHeartbeat(scope).run({
        input: await readLease(scope, stationId, asked),
    });
    return result;
}
