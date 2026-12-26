import type { MedusaContainer } from '@medusajs/framework/types';

import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { syncGoogleMenu } from '../workflows/google/sync-google-menu.ts';

export async function updateGoogle(
    scope: MedusaContainer,
): Promise<JobResult> {
    const { result: menu } = await syncGoogleMenu(scope).run({
        input: { previewOnly: false },
    });
    return { menu };
}

const googleMenu = defineJob({
    name: 'google-menu',
    times: '0 * * * *',
    work: updateGoogle,
});

export default googleMenu;

export const config = googleMenu.config;
