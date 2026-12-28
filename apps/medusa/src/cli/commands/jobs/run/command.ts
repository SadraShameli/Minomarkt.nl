import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';
import { z } from 'zod';

import { findJob } from '~/cli/commands/jobs/find-job';
import { startJob } from '~/cli/start-job';
import { ui } from '~/cli/ui';
import { change, CHANGE_ARGS } from '~/cli/work';

export const command = defineCommand({
    args: {
        ...CHANGE_ARGS,
        name: {
            description: 'Name of the job, as "jobs list" shows it',
            required: true,
            type: 'string',
        },
    },
    meta: {
        description: 'Run one job once, also while all jobs are stopped',
        name: 'run',
    },
    run: ({ args }) =>
        change(args, {
            action: StaffAction.JobRun,
            input: z.object({ name: z.string().min(1) }),
            preview: async (_scope, { name }) => {
                const { times } = await findJob(name);
                ui.lines([
                    `${name} (${times}) zou nu één keer starten, ook als alle taken gestopt zijn.`,
                ]);
            },
            run: async (context, { name }) => {
                await findJob(name);
                await startJob(context, name);
            },
        }),
});
