import { dayOf } from '@minomarkt/shared/dates';
import { dayWithoutYearText } from '@minomarkt/shared/format';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { LANGUAGES, type Locale } from '@minomarkt/shared/values/locale';

import type { AccountTexts } from './account-texts';

interface AskedDay {
    readonly day: Day;
    readonly locale: Locale;
}

export interface PickupDayTexts {
    readonly day: Day;
    readonly isToday: boolean;
    readonly other: string;
    readonly today: string;
}

export function pickupDayTexts(
    t: AccountTexts,
    { day, locale }: AskedDay,
    sentence: (day: string) => string = (text) => text,
): PickupDayTexts {
    const text = dayWithoutYearText(day, locale);
    const first = text.charAt(0).toLocaleUpperCase(LANGUAGES[locale].tag);
    return {
        day,
        isToday: dayOf(new Date()) === day,
        other: sentence(`${first}${text.slice(1)}`),
        today: sentence(t('orders.today')),
    };
}
