import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';

import { syncLists } from '~/cli/commands/search/lists';
import { logWork } from '~/cli/log-work';
import { ui } from '~/cli/ui';
import { change, CHANGE_ARGS, NoInput } from '~/cli/work';
import {
    countSalesRank,
    readRankChanges,
} from '~/workflows/search/count-sales-rank';

const SUBJECT = 'search-ranking';

export const command = defineCommand({
    args: CHANGE_ARGS,
    meta: {
        description: 'Count the sales of 90 days and rank the search lists',
        name: 'ranking',
    },
    run: ({ args }) =>
        change(args, {
            action: StaffAction.JobRun,
            input: NoInput,
            preview: async (scope) => {
                const { changed } = await readRankChanges(scope);
                ui.lines([
                    `De verkooprangorde zou veranderen voor ${changed} gerechten en pakketten.`,
                ]);
            },
            run: async (context) => {
                const { scope } = context;
                const { changed } = await logWork(
                    context,
                    SUBJECT,
                    async () => {
                        const { result } = await countSalesRank(scope).run();
                        await syncLists(scope, undefined);
                        return result;
                    },
                );
                ui.lines([
                    `De verkooprangorde is veranderd voor ${changed} gerechten en pakketten, en staat in de zoeklijsten.`,
                ]);
            },
        }),
});
