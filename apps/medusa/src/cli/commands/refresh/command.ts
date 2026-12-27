import { randomUUID } from 'node:crypto';

import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';

import { ui } from '~/cli/ui';
import { change, CHANGE_ARGS, NoInput } from '~/cli/work';
import { actorOf } from '~/modules/staff/access/log';
import { refreshSite } from '~/workflows/system/refresh-site';

export const command = defineCommand({
    args: CHANGE_ARGS,
    meta: { description: 'Empty the caches of the site', name: 'refresh' },
    run: ({ args }) =>
        change(args, {
            action: StaffAction.SystemRefresh,
            input: NoInput,
            preview: async () =>
                ui.lines([
                    'De site maakt elke pagina opnieuw bij het eerste bezoek. Niemand wordt uitgelogd en winkelwagens blijven staan.',
                ]),
            run: async ({ person, scope }) => {
                const { result } = await refreshSite(scope).run({
                    input: {
                        actor: actorOf(person),
                        channel: Channel.System,
                        key: randomUUID(),
                    },
                });
                if (result.unanswered.length > 0) {
                    throw new Error(
                        `Geen antwoord van: ${result.unanswered.join(', ')}. De caches zijn daar niet geleegd.`,
                    );
                }
                ui.lines(['De caches zijn geleegd.']);
            },
        }),
});
