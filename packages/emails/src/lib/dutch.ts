import { dayText, dayWithoutYearText } from '@minomarkt/shared/format';
import { isolated } from '@minomarkt/shared/isolated';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import { Locale } from '@minomarkt/shared/values/locale';

export function fromPerson(text: string): string {
    return isolated(text, Locale.Dutch);
}

export function pickupText(
    { day, start, end }: ChosenTime,
    locale?: Locale,
): string {
    return `${dayText(day, locale)} · ${start}–${end}`;
}

export function pickupTextWithoutYear(
    { day, start, end }: ChosenTime,
    locale?: Locale,
): string {
    return `${dayWithoutYearText(day, locale)} · ${start}–${end}`;
}

export function shortPickupText({ day, start }: ChosenTime): string {
    return `${dayWithoutYearText(day)} om ${start}`;
}
