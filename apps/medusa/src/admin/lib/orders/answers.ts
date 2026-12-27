import { PickupSettings } from '@minomarkt/shared/settings/pickup';
import { ClockTime, Day, Moment } from '@minomarkt/shared/shapes/basics';
import { OrderInShort } from '@minomarkt/shared/shapes/order';
import { PickupDay } from '@minomarkt/shared/shapes/pickup';
import { NamedPerson } from '@minomarkt/shared/shapes/staff';
import { OrderState } from '@minomarkt/shared/values/order';
import * as z from 'zod';

const cents = z.int();
const count = z.int().nonnegative();

export const BoardAnswer = z.object({
    broken: z.array(z.object({ id: z.string(), number: z.string() })),
    day: z.object({
        averageCents: cents,
        count,
        day: Day,
        perState: z.partialRecord(z.enum(OrderState), count),
        times: z.array(
            z.object({
                end: ClockTime,
                orders: z.array(OrderInShort),
                start: ClockTime,
            }),
        ),
        totalCents: cents,
    }),
    open: z.object({
        count,
        groups: z.array(
            z.object({
                group: z.enum([
                    'late',
                    'lateReady',
                    'today',
                    'later',
                    'noTime',
                    'earlier',
                ]),
                orders: z.array(OrderInShort),
            }),
        ),
        totalCents: cents,
    }),
    readAt: Moment,
    toHandOver: z.array(z.string()),
});
export type BoardAnswer = z.infer<typeof BoardAnswer>;

export const FoundAnswer = z.object({
    orders: z.array(OrderInShort),
    page: z.int().positive(),
    perPage: z.int().positive(),
    total: count,
});
export type FoundAnswer = z.infer<typeof FoundAnswer>;

const PlannedDay = z.object({
    closed: z.boolean(),
    closes: ClockTime.nullable(),
    day: Day,
    opens: ClockTime.nullable(),
    person: NamedPerson.nullable(),
    reason: z.string(),
});

export const DaysAnswer = z.object({
    days: z.array(PickupDay),
    planned: z.array(PlannedDay),
    settings: PickupSettings,
});
export type DaysAnswer = z.infer<typeof DaysAnswer>;

export const DayAnswer = z.object({
    day: PickupDay,
    toTell: z.array(
        z.object({
            isMoved: z.boolean(),
            isTold: z.boolean(),
            order: OrderInShort,
        }),
    ),
});
export type DayAnswer = z.infer<typeof DayAnswer>;
