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
    carryOutClosing,
    closingLines,
    ClosingReason,
} from '~/workflows/staff-orders/confirm-day';

export const command = defineCommand({
    args: {
        ...CHANGE_ARGS,
        day: DAY_ARG,
        reason: { description: 'Why it is closed', type: 'string' },
    },
    meta: {
        description: 'Close pickup on a day and show the orders of that day',
        name: 'close',
    },
    run: ({ args }) =>
        change(args, {
            action: StaffAction.PickupClose,
            input: z.object({
                day: DayAhead,
                reason: ClosingReason.default(''),
            }),
            preview: async (scope, { day, reason }) => {
                await requireOther(scope, day, true);
                ui.lines(await closingLines(scope, FROM_HERE, day, reason));
            },
            run: async ({ person, scope }, { day, reason }) => {
                const lines = await closingLines(scope, FROM_HERE, day, reason);
                await carryOutClosing(
                    scope,
                    { ...FROM_HERE, person },
                    { day, key: randomUUID(), reason },
                );
                ui.lines([...lines, 'Gedaan.']);
            },
        }),
});
