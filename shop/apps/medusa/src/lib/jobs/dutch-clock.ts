import { addDays, addMinutes, dayOf, momentOf } from '@minomarkt/shared/dates';
import { ClockTime } from '@minomarkt/shared/shapes/basics';

const CATCH_UP_MINUTES = 60;
const EVERY_QUARTER = '*/15 * * * *';
const LENGTH_TO_THE_MINUTE = 16;

function isDaily(times: string): boolean {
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
    const today = dayOf(now);
    const due = [today, addDays(today, -1)].find((day) => {
        const start = momentOf(day, times);
        return start <= now && now <= addMinutes(start, CATCH_UP_MINUTES);
    });
    return due ?? null;
}

export function turnByHand(times: string, now: Date): string {
    return isDaily(times) ? dayOf(now) : minuteOf(now);
}
