import { keptTogether } from '@minomarkt/shared/amounts';
import { dayWithoutYearText } from '@minomarkt/shared/format';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';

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
