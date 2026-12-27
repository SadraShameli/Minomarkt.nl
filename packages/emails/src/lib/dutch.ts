import { dayText, dayWithoutYearText } from '@minomarkt/shared/format';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';

export function pickupText({ day, start, end }: ChosenTime): string {
    return `${dayText(day)} · ${start}–${end}`;
}

export function pickupTextWithoutYear({ day, start, end }: ChosenTime): string {
    return `${dayWithoutYearText(day)} · ${start}–${end}`;
}

export function shortPickupText({ day, start }: ChosenTime): string {
    return `${dayWithoutYearText(day)} om ${start}`;
}
