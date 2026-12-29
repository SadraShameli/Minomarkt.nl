import { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { expect, it, vi } from 'vitest';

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

it('says the same all day, and something else after midnight', () => {
    const t = translatorIn(Locale.Dutch, 'account');
    const texts = () => pickupDayTexts(t, { day: DAY, locale: Locale.Dutch });
    vi.useFakeTimers({ now: new Date('2027-01-09T08:00:00.000Z') });
    const morning = texts();
    vi.setSystemTime('2027-01-09T20:00:00.000Z');
    expect(texts()).toEqual(morning);
    expect(morning.isToday).toBe(true);
    vi.setSystemTime('2027-01-09T23:30:00.000Z');
    expect(texts().isToday).toBe(false);
    vi.useRealTimers();
});
