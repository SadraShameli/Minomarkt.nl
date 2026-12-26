import * as z from 'zod';

import { ClockTime } from '../shapes/basics.ts';
import { Weekday } from '../values/order.ts';
import { isWithoutDoubles, RequiredText } from './fields.ts';

const HoursOfDay = z
    .object({
        day: z.enum(Weekday),
        closed: z.boolean(),
        opens: ClockTime.nullable(),
        closes: ClockTime.nullable(),
    })
    .refine(
        ({ closed, opens, closes }) =>
            closed || (opens !== null && closes !== null && opens < closes),
        { path: ['closes'] },
    );

type HoursOfDay = z.infer<typeof HoursOfDay>;

const HoursGroup = z.object({
    name: RequiredText,
    isPickup: z.boolean(),
    days: z
        .array(HoursOfDay)
        .refine((days) => isWithoutDoubles(days.map(({ day }) => day))),
});

function openFrom(day: Weekday, opens: string, closes: string): HoursOfDay {
    return { day, closed: false, opens, closes };
}

const weekdays = Object.values(Weekday);

export const HoursSettings = z.object({
    groups: z
        .array(HoursGroup)
        .refine(
            (groups) => groups.filter(({ isPickup }) => isPickup).length === 1,
        )
        .default([
            {
                name: 'Afhalen',
                isPickup: true,
                days: weekdays.map((day) => openFrom(day, '12:00', '21:00')),
            },
            {
                name: 'Winkel',
                isPickup: false,
                days: weekdays.map((day) =>
                    openFrom(
                        day,
                        day === Weekday.Sunday ? '10:00' : '09:00',
                        '19:00',
                    ),
                ),
            },
        ]),
});

export type HoursSettings = z.infer<typeof HoursSettings>;
