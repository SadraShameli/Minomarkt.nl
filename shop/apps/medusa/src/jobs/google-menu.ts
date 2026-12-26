import type { MedusaContainer } from '@medusajs/framework/types';
import { z } from 'zod';

import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { SYSTEM_MODULE } from '../modules/system/index.ts';
import type { SystemService } from '../modules/system/service.ts';
import {
    compareProducts,
    Verdict,
} from '../workflows/google/compare-products.ts';
import { syncGoogleMenu } from '../workflows/google/sync-google-menu.ts';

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

async function updateMenu(scope: MedusaContainer) {
    const { result } = await syncGoogleMenu(scope).run({
        input: { previewOnly: false },
    });
    return result;
}

export async function updateGoogle(
    scope: MedusaContainer,
): Promise<JobResult> {
    const lastVerdict = await readLastVerdict(scope);
    const [products] = await Promise.allSettled([
        compareProducts(scope, { lastVerdict }),
    ]);
    const menu = await updateMenu(scope);
    if (products.status === 'rejected') {
        throw products.reason;
    }
    return { menu, products: products.value };
}

const googleMenu = defineJob({
    name: JOB,
    times: '0 * * * *',
    work: updateGoogle,
});

export default googleMenu;

export const config = googleMenu.config;
