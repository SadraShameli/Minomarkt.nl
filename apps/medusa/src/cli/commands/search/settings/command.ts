import { DEFAULT_LOCALE } from '@minomarkt/shared/values/locale';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';

import { logWork } from '~/cli/log-work';
import { ui } from '~/cli/ui';
import { change, CHANGE_ARGS, NoInput } from '~/cli/work';
import { algoliaOptionsFor } from '~/workflows/search/index-settings';
import { putSearchSettings } from '~/workflows/search/put-search-settings';
import { readSearchLists } from '~/workflows/search/read-search-lists';

const SUBJECT = 'search-settings';

function requireOn(lists: readonly string[]): string {
    if (lists.length === 0) {
        throw new Error(
            'Algolia staat uit, is niet ingevuld bij de instellingen onder Zoeken, of mag in deze winkel niet worden gebruikt.',
        );
    }
    return lists.join(', ');
}

export const command = defineCommand({
    args: CHANGE_ARGS,
    meta: {
        description:
            'Put settings and synonyms at Algolia again, without the dishes',
        name: 'settings',
    },
    run: ({ args }) =>
        change(args, {
            action: StaffAction.JobRun,
            input: NoInput,
            preview: async (scope) => {
                const lists = requireOn(
                    Object.values(await readSearchLists(scope)),
                );
                const { compounds, synonyms } =
                    algoliaOptionsFor(DEFAULT_LOCALE);
                ui.lines([
                    `${lists} zou de instellingen krijgen, de Nederlandse met ${synonyms.length} synoniemen en ${compounds.length} samengestelde woorden.`,
                ]);
            },
            run: async (context) => {
                const lists = await logWork(context, SUBJECT, async () =>
                    requireOn(await putSearchSettings(context.scope)),
                );
                ui.lines([
                    `De instellingen en synoniemen van ${lists} staan weer goed.`,
                ]);
            },
        }),
});
