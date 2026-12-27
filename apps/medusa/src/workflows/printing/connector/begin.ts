import type { MedusaContainer } from '@medusajs/framework/types';
import { JobState } from '@minomarkt/shared/values/order';

import {
    begin,
    finish,
    JOB_MESSAGES,
    reject,
} from '~/modules/printing/job-machine';

import { readPrintContent } from '../print-content.ts';
import { printingOf } from '../print-settings.ts';
import {
    changeLeasedJob,
    type ConnectorAnswer,
    type Lease,
    readLease,
} from './lease.ts';

export async function beginLeasedJob(
    scope: MedusaContainer,
    stationId: string,
    asked: Lease,
): Promise<ConnectorAnswer> {
    const lease = await readLease(scope, stationId, asked);
    const [queued] = await printingOf(scope).listPrintJobs(
        { id: lease.jobId },
        { select: ['id', 'order_id'], take: 1 },
    );
    const content = queued
        ? await readPrintContent(scope, queued.order_id)
        : null;
    const now = new Date();
    const { conflict, job } = await changeLeasedJob(scope, lease, (present) => {
        if (content === null) {
            return finish(present, {
                message: JOB_MESSAGES.orderGone,
                now,
                printerNumber: '',
                state: JobState.Failed,
            });
        }
        return present.fingerprint === content.fingerprint
            ? begin(present, now)
            : reject(present, now);
    });
    return conflict === null && job && job.state !== JobState.Submitting
        ? { conflict: job.message }
        : { conflict };
}
