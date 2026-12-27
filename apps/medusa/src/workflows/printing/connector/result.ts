import type { MedusaContainer } from '@medusajs/framework/types';

import { finish } from '~/modules/printing/job-machine';

import {
    changeLeasedJob,
    type ConnectorAnswer,
    readLease,
    type Result,
} from './lease.ts';

export async function finishLeasedJob(
    scope: MedusaContainer,
    stationId: string,
    { message, printerJobId, status, ...asked }: Result,
): Promise<ConnectorAnswer> {
    const lease = await readLease(scope, stationId, asked);
    const { conflict } = await changeLeasedJob(scope, lease, (job) =>
        finish(job, {
            message,
            now: new Date(),
            printerNumber: printerJobId,
            state: status,
        }),
    );
    return { conflict };
}
