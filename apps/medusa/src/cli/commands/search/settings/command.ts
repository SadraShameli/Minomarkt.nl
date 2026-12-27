import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';

import { logWork } from '~/cli/log-work';
import { ui } from '~/cli/ui';
import { change, CHANGE_ARGS, NoInput } from '~/cli/work';
import { ALGOLIA_OPTIONS } from '~/workflows/search/index-settings';
import { putSearchSettings } from '~/workflows/search/put-search-settings';
import { readSearchList } from '~/workflows/search/read-search-list';

const SUBJECT = 'search-settings';

function requireOn<Value>(value: Value | null): Value {
    if (value === null) {
        throw new Error(
            'Algolia staat uit, is niet ingevuld bij de instellingen onder Zoeken, of mag in deze winkel niet worden gebruikt.',
        );
    }
    return value;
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
                const list = requireOn(await readSearchList(scope));
                const { compounds, synonyms } = ALGOLIA_OPTIONS;
                ui.lines([
                    `${list} zou de instellingen krijgen, met ${synonyms.length} synoniemen en ${compounds.length} samengestelde woorden.`,
                ]);
            },
            run: async (context) => {
                const list = await logWork(context, SUBJECT, async () =>
                    requireOn(await putSearchSettings(context.scope)),
                );
                ui.lines([
                    `De instellingen en synoniemen van ${list} staan weer goed.`,
                ]);
            },
        }),
});
