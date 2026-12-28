import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';

import { lookAtBoard, rowsOf } from '~/cli/commands/orders/look-at-board';
import { FORMAT_ARGS, ui } from '~/cli/ui';
import { NoInput, PERSON_ARGS, showPersonal } from '~/cli/work';
import { BoardShown } from '~/workflows/staff-orders/read/board';

export const command = defineCommand({
    args: { ...FORMAT_ARGS, ...PERSON_ARGS },
    meta: { description: 'Show every order that is still open', name: 'open' },
    run: ({ args }) =>
        showPersonal(args, {
            action: StaffAction.PersonView,
            input: NoInput,
            run: async (context) => {
                const board = await lookAtBoard(context, BoardShown.Open);
                ui.rows(
                    rowsOf(
                        board.open.groups.flatMap(({ orders }) => orders),
                        board,
                    ),
                    args.format,
                );
            },
        }),
});
