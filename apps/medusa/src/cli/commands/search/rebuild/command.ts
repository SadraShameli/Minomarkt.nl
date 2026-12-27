import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';

import { withSpinner } from '~/cli/base/spinner';
import { changeLines, LIST_NAMES } from '~/cli/commands/search/lists';
import { logWork } from '~/cli/log-work';
import { ui } from '~/cli/ui';
import { change, CHANGE_ARGS, NoInput } from '~/cli/work';
import {
    refreshSearch,
    type SearchRefresh,
} from '~/workflows/search/refresh-search';
import { SEARCH_LISTS } from '~/workflows/search/search-lists';

const SUBJECT = 'search-rebuild';

function refreshText({ failed, rebuilt, refused }: SearchRefresh): string {
    return [
        ...rebuilt.map((list) => `${LIST_NAMES[list]} is opnieuw gevuld.`),
        ...refused.map(
            ({ found, list, present }) =>
                `${LIST_NAMES[list]} is niet vervangen: er zijn ${found} gevonden, en er staan er nu ${present} in.`,
        ),
        ...failed.map(
            ({ error, list }) => `${LIST_NAMES[list]} is mislukt: ${error}.`,
        ),
    ].join(' ');
}

export const command = defineCommand({
    args: CHANGE_ARGS,
    meta: {
        description: 'Fill the search lists again, with settings and synonyms',
        name: 'rebuild',
    },
    run: ({ args }) =>
        change(args, {
            action: StaffAction.JobRun,
            input: NoInput,
            preview: async (scope) => ui.lines(await changeLines(scope, {})),
            run: async (context) => {
                const refresh = await withSpinner(
                    'De zoeklijsten worden opnieuw gevuld.',
                    'Het vullen van de zoeklijsten is afgebroken.',
                    () =>
                        logWork(
                            context,
                            SUBJECT,
                            async () =>
                                (await refreshSearch(context.scope).run())
                                    .result,
                            ({ rebuilt }) =>
                                rebuilt.length === SEARCH_LISTS.length
                                    ? ActionResult.Done
                                    : ActionResult.Failed,
                        ),
                );
                const text = refreshText(refresh);
                if (refresh.rebuilt.length < SEARCH_LISTS.length) {
                    throw new Error(text);
                }
                ui.lines([text]);
            },
        }),
});
