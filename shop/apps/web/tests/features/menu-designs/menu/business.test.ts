import type { HoursForSite } from '@minomarkt/shared/shapes/site-settings';
import { Weekday } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    openingRows,
    phoneText,
} from '~/features/menu-designs/menu/business';

type Day = HoursForSite['groups'][number]['days'][number];

function open(day: Weekday, opens = '12:00', closes = '21:00'): Day {
    return { closed: false, closes, day, opens };
}

const WEEK = Object.values(Weekday);

describe('the opening hours', () => {
    it('are one line when every day is the same', () => {
        expect(openingRows(WEEK.map((day) => open(day)))).toEqual([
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
        expect(openingRows(days.toReversed())).toEqual([
            { days: 'ma', hours: 'gesloten' },
            { days: 'di t/m vr', hours: '12:00–21:00' },
            { days: 'za en zo', hours: '13:00–21:00' },
        ]);
    });

    it('never join over a day that is missing', () => {
        expect(
            openingRows([open(Weekday.Monday), open(Weekday.Wednesday)]),
        ).toEqual([
            { days: 'ma', hours: '12:00–21:00' },
            { days: 'wo', hours: '12:00–21:00' },
        ]);
    });
});

describe('the phone number', () => {
    it.each([
        ['0721234567', '072 123 4567'],
        ['06-12345678', '06 1234 5678'],
        ['+31 72 123 45 67', '+31 72 123 45 67'],
    ])('%s is shown as %s', (typed, shown) => {
        expect(phoneText(typed)).toBe(shown);
    });
});
