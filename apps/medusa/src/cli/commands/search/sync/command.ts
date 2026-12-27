import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';
import { z } from 'zod';

import {
    changeLines,
    type Filling,
    syncLists,
} from '~/cli/commands/search/lists';
import { logWork } from '~/cli/log-work';
import { ui } from '~/cli/ui';
import { change, CHANGE_ARGS } from '~/cli/work';

const SUBJECT = 'search-sync';

function fillingFor(dish: string | undefined): Filling {
    return dish === undefined
        ? { catchup: { since: new Date(0) } }
        : { filters: { id: [dish] } };
}

export const command = defineCommand({
    args: {
        ...CHANGE_ARGS,
        dish: { description: 'Only the dish with this id', type: 'string' },
    },
    meta: {
        description: 'Put only what changed in the search lists',
        name: 'sync',
    },
    run: ({ args }) =>
        change(args, {
            action: StaffAction.JobRun,
            input: z.object({ dish: Id.optional() }),
            preview: async (scope, { dish }) =>
                ui.lines(await changeLines(scope, fillingFor(dish))),
            run: async (context, { dish }) => {
                await logWork(context, SUBJECT, () =>
                    syncLists(context.scope, dish),
                );
                ui.lines(['De zoeklijsten zijn bijgewerkt.']);
            },
        }),
});
