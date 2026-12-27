import type { HoursForSite } from '@minomarkt/shared/shapes/site-settings';
import { Locale } from '@minomarkt/shared/values/locale';
import { Weekday } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { openingRows } from '~/features/menu-designs/menu/business';

import { DUTCH_MENU, menuWordsIn } from '../words-in';

type Day = HoursForSite['groups'][number]['days'][number];

function open(day: Weekday, opens = '12:00', closes = '21:00'): Day {
    return { closed: false, closes, day, opens };
}

const WEEK = Object.values(Weekday);

describe('the opening hours', () => {
    it('are one line when every day is the same', () => {
        expect(openingRows(
                WEEK.map((day) => open(day)),
                DUTCH_MENU,
            )).toEqual([
            { days: 'dagelijks', hours: '12:00–21:00' },
        ]);
    });

    it('join days that follow each other, whatever their order', () => {
        const days = WEEK.map((day): Day => {
            if (day === Weekday.Monday) {
                return { closed: true, closes: null, day, opens: null };
            }
            return day === Weekday.Saturday || day === Weekday.Sunday
                ? open(day, '13:00')
                : open(day);
        });
        expect(openingRows(days.toReversed(), DUTCH_MENU)).toEqual([
            { days: 'ma', hours: 'gesloten' },
            { days: 'di t/m vr', hours: '12:00–21:00' },
            { days: 'za en zo', hours: '13:00–21:00' },
        ]);
    });

    it('never join over a day that is missing', () => {
        expect(
            openingRows(
                [open(Weekday.Monday), open(Weekday.Wednesday)],
                DUTCH_MENU,
            ),
        ).toEqual([
            { days: 'ma', hours: '12:00–21:00' },
            { days: 'wo', hours: '12:00–21:00' },
        ]);
    });

    it.each([
        [Locale.German, 'Mo bis Fr'],
        [Locale.Polish, 'pon. – pt.'],
        [Locale.Persian, 'دوشنبه تا جمعه'],
    ])('name the days in %s', (locale, days) => {
        const workdays = WEEK.slice(0, 5).map((day) => open(day));
        expect(openingRows(workdays, menuWordsIn(locale))[0]?.days).toBe(days);
    });
});
