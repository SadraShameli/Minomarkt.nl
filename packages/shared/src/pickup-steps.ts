import type { ClockTime } from './shapes/basics.ts';

export const DELAY_MINUTES = 15;

const MINUTES_IN_HOUR = 60;

export interface OpenHours {
    readonly closes: ClockTime;
    readonly opens: ClockTime;
}

export function minutesOf(time: ClockTime): number {
    const [hours = 0, minutes = 0] = time.split(':').map(Number);
    return hours * MINUTES_IN_HOUR + minutes;
}

export function clockTimeOf(minutes: number): ClockTime {
    return [Math.floor(minutes / MINUTES_IN_HOUR), minutes % MINUTES_IN_HOUR]
        .map((part) => String(part).padStart(2, '0'))
        .join(':');
}

export function stepsBetween(
    opens: number,
    closes: number,
    step: number,
): number[] {
    const count = Math.max(0, Math.floor((closes - opens) / step));
    return Array.from({ length: count }, (_, place) => opens + place * step);
}

export function startTimes(
    { closes, opens }: OpenHours,
    slotMinutes: number,
): ClockTime[] {
    return stepsBetween(minutesOf(opens), minutesOf(closes), slotMinutes).map(
        clockTimeOf,
    );
}
