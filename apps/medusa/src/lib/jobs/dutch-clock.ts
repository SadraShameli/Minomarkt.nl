import { addDays, addMinutes, dayOf, momentOf } from '@minomarkt/shared/dates';
import { ClockTime } from '@minomarkt/shared/shapes/basics';
import { CronExpressionParser } from 'cron-parser';

const CATCH_UP_MINUTES = 60;
const EVERY_QUARTER = '*/15 * * * *';
const LENGTH_TO_THE_MINUTE = 16;

export function isDaily(times: string): boolean {
    return ClockTime.safeParse(times).success;
}

function minuteOf(now: Date): string {
    return `${now.toISOString().slice(0, LENGTH_TO_THE_MINUTE)}Z`;
}

export function scheduleOf(times: string): string {
    return isDaily(times) ? EVERY_QUARTER : times;
}

export function dueTurn(times: string, now: Date): string | null {
    if (!isDaily(times)) {
        return minuteOf(now);
    }
    const minute = new Date(minuteOf(now));
    const today = dayOf(minute);
    const due = [today, addDays(today, -1)].find((day) => {
        const start = momentOf(day, times);
        return start <= minute && minute <= addMinutes(start, CATCH_UP_MINUTES);
    });
    return due ?? null;
}

export function nextTurn(times: string, now: Date): Date {
    if (isDaily(times)) {
        const today = momentOf(dayOf(now), times);
        return today > now ? today : momentOf(addDays(dayOf(now), 1), times);
    }
    return CronExpressionParser.parse(times, { currentDate: now, tz: 'UTC' })
        .next()
        .toDate();
}

export function isTriedAgain(
    times: string,
    turn: string,
    failedAt: Date,
): boolean {
    return dueTurn(times, nextTurn(scheduleOf(times), failedAt)) === turn;
}

export function turnByHand(times: string, now: Date): string {
    return isDaily(times) ? dayOf(now) : minuteOf(now);
}
