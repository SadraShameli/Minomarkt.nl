import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';
import { z } from 'zod';

import { lookAtBoard, rowsOf } from '~/cli/commands/orders/look-at-board';
import { FORMAT_ARGS, ui } from '~/cli/ui';
import { PERSON_ARGS, showPersonal } from '~/cli/work';
import { BoardShown } from '~/workflows/staff-orders/read/board';

export const command = defineCommand({
    args: {
        ...FORMAT_ARGS,
        ...PERSON_ARGS,
        state: {
            default: BoardShown.Open,
            description: 'Which orders',
            options: Object.values(BoardShown),
            type: 'enum',
        },
    },
    meta: {
        description: 'Show the orders that are picked up today',
        name: 'today',
    },
    run: ({ args }) =>
        showPersonal(args, {
            action: StaffAction.PersonView,
            input: z.object({ state: z.enum(BoardShown) }),
            run: async (context, { state }) => {
                const board = await lookAtBoard(context, state);
                ui.rows(
                    rowsOf(
                        board.day.times.flatMap(({ orders }) => orders),
                        board,
                    ),
                    args.format,
                );
            },
        }),
});
