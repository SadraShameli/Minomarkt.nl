import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { COMMANDS } from '../../telegram/command-list.ts';
import { findAsked, readAsText } from '../../telegram/read-as-text.ts';
import {
    defineCommand,
    defineWork,
    WITHOUT_WORD,
} from '../shop-runner/define-command.ts';

const ScreenInput = z.strictObject({
    words: z.array(z.string()).default([]),
});

export default defineCommand({
    summary: 'Schermen van Telegram',
    works: {
        [WITHOUT_WORD]: defineWork({
            action: StaffAction.PersonView,
            changes: false,
            input: ScreenInput,
            run: async ({ page, person, scope }, { words }) => {
                const [typed = '', ...others] = words;
                const about = findAsked(typed);
                if (person === null || about === null) {
                    throw new Error(
                        `Zeg erbij welk scherm: ${COMMANDS.map(({ name }) => name).join(', ')}.`,
                    );
                }
                const text = await readAsText(scope, {
                    name: about.name,
                    page,
                    person,
                    words: others.join(' '),
                });
                return { lines: text.split('\n') };
            },
            summary:
                'Toont een scherm van de Telegram-bot als tekst en verandert niets: <opdracht> [woorden]',
        }),
    },
});
