import { defineCommand } from 'citty';

import { listAll } from '~/cli/commands/mails/list-all';
import { FORMAT_ARGS, ui } from '~/cli/ui';
import { NoInput, show } from '~/cli/work';

export const command = defineCommand({
    args: FORMAT_ARGS,
    meta: {
        description: 'Show every mail and SMS with its kind',
        name: 'list',
    },
    run: ({ args }) =>
        show(args, {
            input: NoInput,
            run: async () =>
                ui.rows(
                    listAll().map(({ message, number, sample }) => ({
                        nummer: number,
                        naam: message.label,
                        variant: sample.name,
                        soort: message.kind,
                        kanaal: message.channel,
                    })),
                    args.format,
                ),
        }),
});
