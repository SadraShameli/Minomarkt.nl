import { addDays, addMinutes, dayOf, momentOf } from '@minomarkt/shared/dates';
import { ClockTime } from '@minomarkt/shared/shapes/basics';

const CATCH_UP_MINUTES = 60;
const EVERY_QUARTER = '*/15 * * * *';
const LENGTH_TO_THE_MINUTE = 16;
const MINUTES_PER_DAY = 24 * 60;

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
        return (
            start <= minute && minute <= addMinutes(start, CATCH_UP_MINUTES)
        );
    });
    return due ?? null;
}

function fits(field: string | undefined, value: number): boolean {
    if (field === undefined || field === '*') {
        return true;
    }
    const step = /^\*\/(\d+)$/.exec(field)?.[1];
    return step === undefined
        ? value === Number(field)
        : value % Number(step) === 0;
}

export function nextTurn(times: string, now: Date): Date | null {
    if (isDaily(times)) {
        const today = momentOf(dayOf(now), times);
        return today > now
            ? today
            : momentOf(addDays(dayOf(now), 1), times);
    }
    const [minute, hour] = times.split(' ');
    const thisMinute = new Date(minuteOf(now));
    for (let later = 1; later <= MINUTES_PER_DAY; later += 1) {
        const moment = addMinutes(thisMinute, later);
        if (
            fits(minute, moment.getUTCMinutes()) &&
            fits(hour, moment.getUTCHours())
        ) {
            return moment;
        }
    }
    return null;
}

export function isTriedAgain(
    times: string,
    turn: string,
    failedAt: Date,
): boolean {
    const next = nextTurn(scheduleOf(times), failedAt);
    return next !== null && dueTurn(times, next) === turn;
}

export function turnByHand(times: string, now: Date): string {
    return isDaily(times) ? dayOf(now) : minuteOf(now);
}
