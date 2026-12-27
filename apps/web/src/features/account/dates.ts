import { dayWithoutYearText } from '@minomarkt/shared/format';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { LANGUAGES, type Locale } from '@minomarkt/shared/values/locale';

import type { AccountTexts } from './account-texts';

interface PickupDay {
    readonly day: Day;
    readonly locale: Locale;
    readonly today: Day;
}

export function pickupDayText(
    t: AccountTexts,
    { day, locale, today }: PickupDay,
): string {
    if (day === today) {
        return t('orders.today');
    }
    const text = dayWithoutYearText(day, locale);
    return `${text.charAt(0).toLocaleUpperCase(LANGUAGES[locale].tag)}${text.slice(1)}`;
}
