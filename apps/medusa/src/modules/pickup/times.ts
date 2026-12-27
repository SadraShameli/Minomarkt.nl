import { tz } from '@date-fns/tz';
import {
    addDays,
    addMinutes,
    dayOf,
    momentOf,
    SHOP_TIME_ZONE,
    timeOf,
} from '@minomarkt/shared/dates';
import { stepsBetween } from '@minomarkt/shared/pickup-steps';
import type { HoursSettings } from '@minomarkt/shared/settings/hours';
import type { PickupSettings } from '@minomarkt/shared/settings/pickup';
import type { ClockTime, Day } from '@minomarkt/shared/shapes/basics';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import type { OtherDay } from '@minomarkt/shared/shapes/pickup';
import { PickupTimeState } from '@minomarkt/shared/values/order';
import { format, startOfSecond } from 'date-fns';

import { countBusiest, type TimeSpan } from './count';

const MINUTE_MS = 60_000;

export const TimeRule = {
    Offered: 'offered',
    Payable: 'payable',
    Later: 'later',
    Any: 'any',
} as const;

export type TimeRule = (typeof TimeRule)[keyof typeof TimeRule];

export type WantedTime =
    | {
          readonly rule: typeof TimeRule.Offered;
          readonly chosen: ChosenTime;
          readonly onlyDay: Day | null;
      }
    | ({
          readonly rule: Exclude<TimeRule, typeof TimeRule.Offered>;
      } & TimeSpan);

export interface PickupRules {
    readonly pickup: PickupSettings;
    readonly hours: HoursSettings;
}

export interface Situation extends PickupRules {
    readonly now: Date;
    readonly otherDays: readonly OtherDay[];
    readonly bookings: readonly TimeSpan[];
}

export interface OfferedTime extends TimeSpan {
    readonly start: ClockTime;
    readonly end: ClockTime;
    readonly state: PickupTimeState;
    readonly taken: number;
    readonly maximum: number;
}

export interface OfferedDay {
    readonly day: Day;
    readonly opens: ClockTime;
    readonly closes: ClockTime;
    readonly times: readonly OfferedTime[];
}

export interface JudgedTime extends TimeSpan {
    readonly isFull: boolean;
}

export function chosenTimeOf({ startsAt, endsAt }: TimeSpan): ChosenTime {
    return {
        day: dayOf(startsAt),
        start: timeOf(startsAt),
        end: timeOf(endsAt),
    };
}

export function dayOfWanted(wanted: WantedTime): Day {
    return wanted.rule === TimeRule.Offered
        ? wanted.chosen.day
        : dayOf(wanted.startsAt);
}

export function daysToOffer(
    now: Date,
    daysAhead: number,
    onlyDay: Day | null,
): Day[] {
    const today = dayOf(now);
    if (onlyDay !== null) {
        return onlyDay < today ? [] : [onlyDay];
    }
    return Array.from({ length: daysAhead }, (_, days) => addDays(today, days));
}

export function openHoursOf(
    day: Day,
    { hours, otherDays }: Pick<Situation, 'hours' | 'otherDays'>,
): { opens: ClockTime; closes: ClockTime } | null {
    const weekday = format(momentOf(day, '12:00'), 'EEEE', {
        in: tz(SHOP_TIME_ZONE),
    }).toLowerCase();
    const found =
        otherDays.find((other) => other.day === day) ??
        hours.groups
            .find(({ isPickup }) => isPickup)
            ?.days.find((ofWeek) => ofWeek.day === weekday);
    if (
        found === undefined ||
        found.closed ||
        found.opens === null ||
        found.closes === null
    ) {
        return null;
    }
    return { opens: found.opens, closes: found.closes };
}

function earliestStart({ now, pickup }: Situation): Date {
    return startOfSecond(addMinutes(now, Math.max(1, pickup.leadMinutes)));
}

function timesBetween(opens: Date, closes: Date, minutes: number): TimeSpan[] {
    return stepsBetween(
        opens.getTime(),
        closes.getTime(),
        minutes * MINUTE_MS,
    ).map((start) => {
        const startsAt = new Date(start);
        return { startsAt, endsAt: addMinutes(startsAt, minutes) };
    });
}

export function offerDays(
    situation: Situation,
    onlyDay: Day | null,
): OfferedDay[] {
    const { now, pickup, bookings } = situation;
    const earliest = earliestStart(situation);
    const maximum = pickup.ordersPerSlot;
    return daysToOffer(now, pickup.daysAhead, onlyDay).flatMap((day) => {
        const open = openHoursOf(day, situation);
        if (open === null) {
            return [];
        }
        const times = timesBetween(
            momentOf(day, open.opens),
            momentOf(day, open.closes),
            pickup.slotMinutes,
        )
            .filter(({ startsAt }) => startsAt >= earliest)
            .map((time) => {
                const taken = countBusiest(time, bookings);
                return {
                    ...time,
                    start: timeOf(time.startsAt),
                    end: timeOf(time.endsAt),
                    state:
                        taken < maximum
                            ? PickupTimeState.Free
                            : PickupTimeState.Full,
                    taken,
                    maximum,
                };
            });
        return times.length === 0 ? [] : [{ day, ...open, times }];
    });
}

function liesInHours(
    { startsAt, endsAt }: TimeSpan,
    situation: Situation,
): boolean {
    const day = dayOf(startsAt);
    const open = openHoursOf(day, situation);
    return (
        open !== null &&
        endsAt > startsAt &&
        startsAt >= momentOf(day, open.opens) &&
        endsAt <= momentOf(day, open.closes)
    );
}

export function judgeTime(
    wanted: WantedTime,
    situation: Situation,
): JudgedTime | null {
    if (wanted.rule === TimeRule.Offered) {
        const { chosen, onlyDay } = wanted;
        const alike = offerDays(situation, onlyDay)
            .filter(({ day }) => day === chosen.day)
            .flatMap(({ times }) => times)
            .filter(
                ({ start, end }) =>
                    start === chosen.start && end === chosen.end,
            );
        const time =
            alike.find(({ state }) => state === PickupTimeState.Free) ??
            alike[0];
        return time === undefined
            ? null
            : {
                  startsAt: time.startsAt,
                  endsAt: time.endsAt,
                  isFull: time.state === PickupTimeState.Full,
              };
    }
    const { rule, startsAt, endsAt } = wanted;
    const isPossible = {
        [TimeRule.Any]: () => true,
        [TimeRule.Later]: () =>
            startsAt > situation.now && liesInHours(wanted, situation),
        [TimeRule.Payable]: () =>
            startsAt >= earliestStart(situation) &&
            liesInHours(wanted, situation),
    }[rule]();
    return isPossible
        ? {
              startsAt,
              endsAt,
              isFull:
                  countBusiest(wanted, situation.bookings) >=
                  situation.pickup.ordersPerSlot,
          }
        : null;
}
