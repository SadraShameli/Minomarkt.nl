import type { MedusaContainer } from '@medusajs/framework/types';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { Channel } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { readDay } from '~/telegram/forms/values';
import { requireDayAhead } from '~/workflows/orders/change-pickup-day';
import { readPickupDay } from '~/workflows/staff-orders/read/pickup-days';

export const FROM_HERE = { channel: Channel.System };

export const DAY_ARG = {
    description: 'The day, such as 2027-01-10 or morgen',
    required: true,
    type: 'string',
} as const;

export const DayAhead = z.string().transform((typed, context) => {
    const day = readDay(typed, new Date());
    if (day === null) {
        context.addIssue({ code: 'custom' });
        return z.NEVER;
    }
    return day;
});

export async function requireOther(
    scope: MedusaContainer,
    day: Day,
    wantsClosed: boolean,
): Promise<void> {
    requireDayAhead(day);
    const { closing } = await readPickupDay(scope, day);
    if ((closing !== null) === wantsClosed) {
        throw new Error(
            wantsClosed
                ? 'Deze dag is al gesloten. Er verandert niets.'
                : 'Deze dag is niet gesloten. Er verandert niets.',
        );
    }
}
