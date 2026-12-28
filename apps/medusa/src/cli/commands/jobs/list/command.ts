import { dayOf, timeOf } from '@minomarkt/shared/dates';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';

import { FORMAT_ARGS, ui } from '~/cli/ui';
import { NoInput, show } from '~/cli/work';
import { nextTurn } from '~/lib/jobs/dutch-clock';
import { readSettings } from '~/modules/system/settings/read';
import { readJobs } from '~/workflows/messages/message-overview';

function momentText(moment: Date | null | undefined): string | null {
    return moment ? `${dayOf(moment)} ${timeOf(moment)}` : null;
}

export const command = defineCommand({
    args: FORMAT_ARGS,
    meta: {
        description: 'Show every job with its last and next turn',
        name: 'list',
    },
    run: ({ args }) =>
        show(args, {
            input: NoInput,
            run: async (scope) => {
                const [jobs, { jobsStopped }] = await Promise.all([
                    readJobs(scope),
                    readSettings(SettingGroup.Running, { fresh: true }),
                ]);
                const now = new Date();
                ui.rows(
                    jobs.map(({ lastGoodRun, lastRun, name, times }) => ({
                        taak: name,
                        tijden: times,
                        'laatste keer': momentText(lastRun?.started_at),
                        'laatste keer goed': momentText(
                            lastGoodRun?.started_at,
                        ),
                        fout: lastRun?.error ?? null,
                        'volgende keer': jobsStopped
                            ? 'gestopt'
                            : momentText(nextTurn(times, now)),
                    })),
                    args.format,
                );
            },
        }),
});
