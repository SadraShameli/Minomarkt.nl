import { randomUUID } from 'node:crypto';

import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { refreshSite } from '../../workflows/system/refresh-site.ts';
import {
    actorFrom,
    defineCommand,
    defineWork,
    NoInput,
    WITHOUT_WORD,
} from '../shop-runner/define-command.ts';

export default defineCommand({
    summary: 'Caches',
    works: {
        [WITHOUT_WORD]: defineWork({
            action: StaffAction.SystemRefresh,
            changes: true,
            input: NoInput,
            run: async (context) => {
                const { result } = await refreshSite(context.scope).run({
                    input: {
                        actor: actorFrom(context),
                        channel: Channel.System,
                        key: randomUUID(),
                    },
                });
                if (result.unanswered.length > 0) {
                    throw new Error(
                        `Geen antwoord van: ${result.unanswered.join(', ')}. De caches zijn daar niet geleegd.`,
                    );
                }
                return { lines: ['De caches zijn geleegd.'] };
            },
            summary: 'Leegt de caches van de site',
            test: async () => ({
                lines: [
                    'De site maakt elke pagina opnieuw bij het eerste bezoek. Niemand wordt uitgelogd en winkelwagens blijven staan.',
                ],
            }),
        }),
    },
});
