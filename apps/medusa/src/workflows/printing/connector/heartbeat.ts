import type { MedusaContainer } from '@medusajs/framework/types';

import { extend } from '~/modules/printing/job-machine';

import { printingOf } from '../print-settings.ts';
import {
    changeLeasedJob,
    type ConnectorAnswer,
    type Lease,
    readLease,
} from './lease.ts';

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
    const lease = await readLease(scope, stationId, asked);
    const { conflict } = await changeLeasedJob(scope, lease, (job) =>
        extend(job, new Date()),
    );
    return { conflict };
}
