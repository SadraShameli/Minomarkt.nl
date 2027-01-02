import type { MedusaContainer } from '@medusajs/framework/types';
import { z } from 'zod';

import { defineJob } from '~/lib/jobs/run-job';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { reconnectWaitingBots, type SilentSince } from '~/telegram/setup';

const NAME = 'telegram-waiting';

const Kept = z.object({
    silentSince: z.record(z.string(), z.iso.datetime()).default({}),
});

async function readSilentSince(scope: MedusaContainer): Promise<SilentSince> {
    const [last] = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listJobRuns(
            { job: NAME, complete: true },
            { order: { started_at: 'DESC' }, take: 1 },
        );
    return Kept.safeParse(last?.result).data?.silentSince ?? {};
}

const job = defineJob({
    name: NAME,
    times: '*/2 * * * *',
    work: async (scope) => reconnectWaitingBots(await readSilentSince(scope)),
});

export default job;

export const config = job.config;
