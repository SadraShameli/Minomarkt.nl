import type { DayHours, OtherDay } from '@minomarkt/shared/shapes/pickup';
import { Locale } from '@minomarkt/shared/values/locale';
import { Weekday } from '@minomarkt/shared/values/order';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import {
    hoursRows,
    openingAt,
    openingOfDay,
} from '~/components/page/opening-text';

const FIXED_SPACE = /\u00A0/g;

const t = translatorIn(Locale.Dutch, 'opening');
const DUTCH = wordsIn(Locale.Dutch);

function wordsIn(locale: Locale) {
    return { locale, t: translatorIn(locale, 'common.hours') };
}

function hours(weekday: Weekday, opens = '12:00', closes = '21:00'): DayHours {
    return { closed: false, closes, opens, weekday };
}

const EVERY_DAY = Object.values(Weekday).map((weekday) => hours(weekday));

function textAt(
    moment: string,
    days: readonly DayHours[] = EVERY_DAY,
    otherDays: readonly OtherDay[] = [],
): string {
    return openingAt({ days, otherDays }, new Date(moment), t).text.replace(
        FIXED_SPACE,
        ' ',
    );
}

describe('openingAt', () => {
    it('follows an ordinary day', () => {
        expect(textAt('2027-01-13T10:59:00Z')).toBe(
            'Vandaag open van 12:00 tot 21:00',
        );
        expect(textAt('2027-01-13T11:00:00Z')).toBe('Nu open tot 21:00');
        expect(textAt('2027-01-13T19:59:00Z')).toBe('Nu open tot 21:00');
        expect(textAt('2027-01-13T20:00:00Z')).toBe(
            'Morgen open van 12:00 tot 21:00',
        );
    });

    it('knows a closed day', () => {
        const days = EVERY_DAY.map((day) =>
            day.weekday === Weekday.Wednesday ? { ...day, closed: true } : day,
        );
        expect(textAt('2027-01-13T12:00:00Z', days)).toBe('Vandaag gesloten');
        expect(textAt('2027-01-12T20:30:00Z', days)).toBe('Nu gesloten');
    });

    it('puts a day with other hours first', () => {
        const other = {
            closed: false,
            closes: '18:00',
            day: '2027-01-13',
            opens: '14:00',
        };
        expect(textAt('2027-01-13T12:30:00Z', EVERY_DAY, [other])).toBe(
            'Vandaag open van 14:00 tot 18:00',
        );
        expect(textAt('2027-01-12T20:30:00Z', EVERY_DAY, [other])).toBe(
            'Morgen open van 14:00 tot 18:00',
        );
        expect(
            textAt('2027-01-13T12:30:00Z', EVERY_DAY, [
                { ...other, closed: true },
            ]),
        ).toBe('Vandaag gesloten');
    });

    it('keeps the time of the shop when the clock changes', () => {
        expect(textAt('2027-03-27T10:59:00Z')).toContain('Vandaag open');
        expect(textAt('2027-03-28T09:59:00Z')).toContain('Vandaag open');
        expect(textAt('2027-03-28T10:00:00Z')).toBe('Nu open tot 21:00');
        expect(textAt('2027-10-30T10:00:00Z')).toBe('Nu open tot 21:00');
        expect(textAt('2027-10-31T10:59:00Z')).toContain('Vandaag open');
        expect(textAt('2027-10-31T11:00:00Z')).toBe('Nu open tot 21:00');
    });
});

describe('openingOfDay', () => {
    it('stays true all day', () => {
        const texts = ['2027-01-13T06:00:00Z', '2027-01-13T22:00:00Z'].map(
            (moment) => openingOfDay({ days: EVERY_DAY }, new Date(moment), t),
        );
        expect(new Set(texts).size).toBe(1);
    });
});

describe('hoursRows', () => {
    it.each([
        [Locale.English, 'Monday to Sunday'],
        [Locale.German, 'Montag bis Sonntag'],
        [Locale.Turkish, 'Pazartesi – Pazar'],
        [Locale.Arabic, 'الإثنين – الأحد'],
        [Locale.Persian, 'دوشنبه تا یکشنبه'],
        [Locale.Polish, 'Poniedziałek – niedziela'],
        [Locale.Ukrainian, 'Понеділок – неділя'],
    ])('names the days in %s', (locale, label) => {
        const [row] = hoursRows(EVERY_DAY, EVERY_DAY, wordsIn(locale));
        expect(row?.label).toBe(label);
    });

    it('joins equal days that follow each other', () => {
        const shop = EVERY_DAY.map((day) =>
            day.weekday === Weekday.Saturday ? { ...day, opens: '10:00' } : day,
        );
        expect(hoursRows(EVERY_DAY, shop, DUTCH).map(({ label }) => label)).toEqual([
            'Maandag t/m vrijdag',
            'Zaterdag',
            'Zondag',
        ]);
    });

    it('leaves out a day without hours and names a closed one', () => {
        const rows = hoursRows(
            [hours(Weekday.Monday)],
            [{ ...hours(Weekday.Tuesday), closed: true }],
            DUTCH,
        );
        expect(rows).toEqual([
            {
                label: 'Maandag',
                pickup: '12:00–21:00',
                shop: 'Gesloten',
                weekdays: [Weekday.Monday],
            },
            {
                label: 'Dinsdag',
                pickup: 'Gesloten',
                shop: 'Gesloten',
                weekdays: [Weekday.Tuesday],
            },
        ]);
    });
});
