import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';
import { z } from 'zod';

import { FORMAT_ARGS, ui } from '~/cli/ui';
import { Page, PAGE_ARGS, PERSON_ARGS, showPersonal } from '~/cli/work';
import { COMMANDS } from '~/telegram/command-list';
import { findAsked, readAsText } from '~/telegram/read-as-text';

export const command = defineCommand({
    args: {
        ...FORMAT_ARGS,
        ...PAGE_ARGS,
        ...PERSON_ARGS,
        words: {
            description: 'Command of the Telegram bot, and its words',
            required: false,
            type: 'positional',
            valueHint: 'words...',
        },
    },
    meta: {
        description: 'Show a screen of the Telegram bot and change nothing',
        name: 'screen',
    },
    run: ({ args }) =>
        showPersonal(args, {
            action: StaffAction.PersonView,
            input: z.object({ page: Page, words: z.string().default('') }),
            run: async ({ person, scope }, { page, words }) => {
                const [typed = '', ...others] = words.split(' ');
                const about = findAsked(typed);
                if (about === null) {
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
                ui.lines(text.split('\n'), args.format);
            },
        }),
});
