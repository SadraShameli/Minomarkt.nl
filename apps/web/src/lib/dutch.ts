import { timeOf } from '@minomarkt/shared/dates';
import { dayWithoutYearText } from '@minomarkt/shared/format';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';

export function dayAndTimeText(moment: Moment): string {
    return `${dayWithoutYearText(moment)} om ${timeOf(new Date(moment))}`;
}

export function pickupClockText({ end, start }: ChosenTime): string {
    return `${start}–${end}`;
}

export function pickupText(time: ChosenTime): string {
    return `${dayWithoutYearText(time.day)}, ${pickupClockText(time)}`;
}

export function startText({ day, start }: ChosenTime): string {
    return `${dayWithoutYearText(day)} · ${start}`;
}
