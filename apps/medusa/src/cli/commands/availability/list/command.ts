import { shortMomentText } from '@minomarkt/shared/format';
import { defineCommand } from 'citty';
import { z } from 'zod';

import { STATE_NAMES } from '~/cli/commands/availability/switch-item';
import { Words } from '~/cli/commands/availability/words';
import { FORMAT_ARGS, type Row, ui } from '~/cli/ui';
import { show } from '~/cli/work';
import type { AvailabilityItem } from '~/workflows/catalogue/availability';
import { readAvailability } from '~/workflows/catalogue/read/read-availability';

function rowOf(item: AvailabilityItem): Row {
    const { id, name, offBy, offSince, place, state, stock } = item;
    return {
        id,
        naam: name,
        bij: place,
        staat: STATE_NAMES[state],
        voorraad: stock,
        'uit sinds': offSince === null ? null : shortMomentText(offSince),
        'uitgezet door': offBy,
    };
}

export const command = defineCommand({
    args: {
        ...FORMAT_ARGS,
        words: {
            description: 'Part of the name of a dish or choice',
            required: false,
            type: 'positional',
            valueHint: 'words...',
        },
    },
    meta: {
        description: 'Show what is off or sold out, or find a dish or choice',
        name: 'list',
    },
    run: ({ args }) =>
        show(args, {
            input: z.object({ words: Words.optional() }),
            run: async (scope, { words }) => {
                const { found, off } = await readAvailability(scope, {
                    words,
                });
                ui.rows(
                    (words === undefined ? off : found).map(rowOf),
                    args.format,
                );
            },
        }),
});
