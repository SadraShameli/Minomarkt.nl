import type { MedusaContainer } from '@medusajs/framework/types';
import { z } from 'zod';

import { doTogether } from '~/lib/do-each';
import { defineJob, type JobResult } from '~/lib/jobs/run-job';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { compareProducts, Verdict } from '~/workflows/google/compare-products';
import { syncGoogleMenu } from '~/workflows/google/sync-google-menu';

const JOB = 'google-menu';

const LastResult = z.object({ products: z.object({ verdict: Verdict }) });

async function readLastVerdict(
    scope: MedusaContainer,
): Promise<Verdict | null> {
    const [last] = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listJobRuns(
            { complete: true, job: JOB },
            { order: { started_at: 'DESC' }, take: 1 },
        );
    const result = LastResult.safeParse(last?.result);
    return result.success ? result.data.products.verdict : null;
}

export function updateGoogle(scope: MedusaContainer): Promise<JobResult> {
    return doTogether({
        menu: () => syncGoogleMenu(scope, { previewOnly: false }),
        products: async () =>
            compareProducts(scope, {
                lastVerdict: await readLastVerdict(scope),
            }),
    });
}

const googleMenu = defineJob({
    name: JOB,
    times: '0 * * * *',
    work: updateGoogle,
});

export default googleMenu;

export const config = googleMenu.config;
