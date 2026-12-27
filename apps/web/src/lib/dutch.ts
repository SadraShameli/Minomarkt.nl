import { keptTogether } from '@minomarkt/shared/amounts';
import { timeOf } from '@minomarkt/shared/dates';
import { dayWithoutYearText } from '@minomarkt/shared/format';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';

export function dayAndTimeText(moment: Moment): string {
    return `${dayWithoutYearText(moment)} om ${timeOf(new Date(moment))}`;
}

export function pickupClockText(
    { end, start }: Pick<ChosenTime, 'end' | 'start'>,
    locale: Locale = DEFAULT_LOCALE,
): string {
    return keptTogether(`${start}–${end}`, locale);
}

export function pickupText(
    time: ChosenTime,
    locale: Locale = DEFAULT_LOCALE,
): string {
    return `${dayWithoutYearText(time.day, locale)}, ${pickupClockText(time, locale)}`;
}

export function startText(
    { day, start }: ChosenTime,
    locale: Locale = DEFAULT_LOCALE,
): string {
    return `${dayWithoutYearText(day, locale)} · ${start}`;
}
