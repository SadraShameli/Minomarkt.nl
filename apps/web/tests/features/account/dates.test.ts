import { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { expect, it } from 'vitest';

import { pickupDayText } from '~/features/account/dates';

const DAY = '2027-01-09';

function textIn(locale: Locale, today: string): string {
    return pickupDayText(translatorIn(locale, 'account'), {
        day: DAY,
        locale,
        today,
    });
}

it.each([
    [Locale.Dutch, 'Vandaag', 'Zaterdag 9 januari'],
    [Locale.German, 'Heute', 'Samstag, 9. Januar'],
    [Locale.Turkish, 'Bugün', '9 Ocak Cumartesi'],
    [Locale.Polish, 'Dzisiaj', 'Sobota, 9 stycznia'],
])('names today and spells out another day in %s', (locale, now, other) => {
    expect(textIn(locale, DAY)).toBe(now);
    expect(textIn(locale, '2027-01-08')).toBe(other);
});
