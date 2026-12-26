import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { JobState } from '@minomarkt/shared/values/order';

import {
    begin,
    finish,
    JOB_MESSAGES,
    reject,
} from '../../../modules/printing/job-machine.ts';
import { readPrintContent } from '../print-content.ts';
import { printingOf } from '../print-settings.ts';
import {
    changeLeasedJob,
    type ConnectorAnswer,
    type Lease,
    type LeasedJobInput,
    readLease,
} from './lease.ts';

interface BeginInput extends LeasedJobInput {
    readonly fingerprint: string | null;
}

const beginStep = createStep(
    'begin-leased-job',
    async ({ fingerprint, ...lease }: BeginInput, { container }) => {
        const now = new Date();
        const { conflict, job } = await changeLeasedJob(
            container,
            lease,
            (present) => {
                if (fingerprint === null) {
                    return finish(present, {
                        message: JOB_MESSAGES.orderGone,
                        now,
                        printerNumber: '',
                        state: JobState.Failed,
                    });
                }
                return present.fingerprint === fingerprint
                    ? begin(present, now)
                    : reject(present, now);
            },
        );
        const answer: ConnectorAnswer =
            conflict === null && job && job.state !== JobState.Submitting
                ? { conflict: job.message }
                : { conflict };
        return new StepResponse(answer);
    },
);

export const beginPrintJob = createWorkflow(
    'begin-print-job',
    (input: WorkflowData<BeginInput>) => new WorkflowResponse(beginStep(input)),
);

export async function beginLeasedJob(
    scope: MedusaContainer,
    stationId: string,
    asked: Lease,
): Promise<ConnectorAnswer> {
    const lease = await readLease(scope, stationId, asked);
    const [job] = await printingOf(scope).listPrintJobs(
        { id: lease.jobId },
        { select: ['id', 'order_id'], take: 1 },
    );
    const content = job ? await readPrintContent(scope, job.order_id) : null;
    const { result } = await beginPrintJob(scope).run({
        input: { ...lease, fingerprint: content?.fingerprint ?? null },
    });
    return result;
}
