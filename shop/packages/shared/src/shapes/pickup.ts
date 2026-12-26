import * as z from 'zod';

import { PickupTimeState, Weekday } from '../values/order.ts';
import {
    ClockTime,
    Day,
    LONGEST_SHORT_REASON,
    Moment,
} from './basics.ts';
import { ActorInput, NamedPerson } from './staff.ts';

export const ChosenTime = z.object({
    day: Day,
    start: ClockTime,
    end: ClockTime,
});
export type ChosenTime = z.infer<typeof ChosenTime>;

export const DayHours = z.object({
    weekday: z.enum(Weekday),
    closed: z.boolean(),
    opens: ClockTime.nullable(),
    closes: ClockTime.nullable(),
});
export type DayHours = z.infer<typeof DayHours>;

export const OtherDay = z.object({
    day: Day,
    closed: z.boolean(),
    opens: ClockTime.nullable(),
    closes: ClockTime.nullable(),
});
export type OtherDay = z.infer<typeof OtherDay>;

export const ShopStatus = z.object({
    now: Moment,
    orderingOn: z.boolean(),
    onlyThisVisitor: z.boolean(),
    reopensAt: Moment.nullable(),
    pickupHours: z.array(DayHours),
    shopHours: z.array(DayHours),
    otherDays: z.array(OtherDay),
    daysAhead: z.int().positive(),
    slotMinutes: z.int().positive(),
    leadMinutes: z.int().nonnegative(),
});
export type ShopStatus = z.infer<typeof ShopStatus>;

export const PickupTime = z.object({
    start: ClockTime,
    end: ClockTime,
    startsAt: Moment,
    endsAt: Moment,
    state: z.enum(PickupTimeState),
    places: z
        .object({
            taken: z.int().nonnegative(),
            maximum: z.int().positive(),
        })
        .nullable(),
});
export type PickupTime = z.infer<typeof PickupTime>;

export const PickupDay = z.object({
    day: Day,
    closed: z.boolean(),
    opens: ClockTime.nullable(),
    closes: ClockTime.nullable(),
    times: z.array(PickupTime),
    closing: z
        .object({ reason: z.string(), person: NamedPerson.nullable() })
        .nullable(),
});
export type PickupDay = z.infer<typeof PickupDay>;

export const CloseDayInput = ActorInput.extend({
    day: Day,
    reason: z.string().trim().max(LONGEST_SHORT_REASON),
});
export type CloseDayInput = z.infer<typeof CloseDayInput>;

export const ReopenDayInput = ActorInput.extend({ day: Day });
export type ReopenDayInput = z.infer<typeof ReopenDayInput>;

export const StopOrderingInput = ActorInput.extend({
    reason: z.string().trim().max(LONGEST_SHORT_REASON),
    reopensAt: Moment.nullable(),
});
export type StopOrderingInput = z.infer<typeof StopOrderingInput>;

export const StartOrderingInput = ActorInput;
export type StartOrderingInput = z.infer<typeof StartOrderingInput>;
