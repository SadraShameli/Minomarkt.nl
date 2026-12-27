import { randomUUID } from 'node:crypto';

import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';
import { z } from 'zod';

import {
    DAY_ARG,
    DayAhead,
    FROM_HERE,
    requireOther,
} from '~/cli/commands/pickup/day-ahead';
import { ui } from '~/cli/ui';
import { change, CHANGE_ARGS } from '~/cli/work';
import {
    carryOutReopening,
    reopeningLines,
} from '~/workflows/staff-orders/confirm-day';

export const command = defineCommand({
    args: { ...CHANGE_ARGS, day: DAY_ARG },
    meta: { description: 'Open a closed day again', name: 'reopen' },
    run: ({ args }) =>
        change(args, {
            action: StaffAction.PickupReopen,
            input: z.object({ day: DayAhead }),
            preview: async (scope, { day }) => {
                await requireOther(scope, day, false);
                ui.lines(await reopeningLines(scope, day));
            },
            run: async ({ person, scope }, { day }) => {
                const lines = await reopeningLines(scope, day);
                await carryOutReopening(
                    scope,
                    { ...FROM_HERE, person },
                    { day, key: randomUUID() },
                );
                ui.lines([...lines, 'Gedaan.']);
            },
        }),
});
