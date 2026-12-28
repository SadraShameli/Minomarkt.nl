import { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { expect, it } from 'vitest';

import { pickupDayTexts } from '~/features/account/dates';

const DAY = '2027-01-09';

it.each([
    [Locale.Dutch, 'Vandaag', 'Zaterdag 9 januari'],
    [Locale.German, 'Heute', 'Samstag, 9. Januar'],
    [Locale.Turkish, 'Bugün', '9 Ocak Cumartesi'],
    [Locale.Polish, 'Dzisiaj', 'Sobota, 9 stycznia'],
])('names today and spells out another day in %s', (locale, today, other) => {
    const t = translatorIn(locale, 'account');
    expect(pickupDayTexts(t, { day: DAY, locale })).toMatchObject({
        day: DAY,
        other,
        today,
    });
    expect(
        pickupDayTexts(t, { day: DAY, locale }, (day) => `(${day})`),
    ).toMatchObject({ other: `(${other})`, today: `(${today})` });
});
