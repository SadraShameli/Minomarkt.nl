import {
    conjunctionText,
    dateText,
    dayMonthText,
    dayText,
    dayWithoutYearText,
    disjunctionText,
    momentText,
    monthText,
    numberText,
    percentText,
    shortDayMonthText,
    shortDayText,
    shortMomentText,
    shortWeekdayText,
    weekdayText,
} from '@minomarkt/shared/format';
import { Locale } from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

const DAY = '2027-01-09';
const LATE = '2027-07-09T22:30:00.000Z';

describe('a date in Dutch', () => {
    it.each([
        [dateText, '9 januari 2027', '10 juli 2027'],
        [dayText, 'zaterdag 9 januari 2027', 'zaterdag 10 juli 2027'],
        [dayWithoutYearText, 'zaterdag 9 januari', 'zaterdag 10 juli'],
        [dayMonthText, '9 januari', '10 juli'],
        [monthText, 'jan 2027', 'jul 2027'],
        [shortDayText, '9 jan 2027', '10 jul 2027'],
        [shortDayMonthText, '9 jan', '10 jul'],
        [weekdayText, 'zaterdag', 'zaterdag'],
        [shortWeekdayText, 'za', 'za'],
    ])('is the day in the shop: %o', (write, day, moment) => {
        expect(write(DAY)).toBe(day);
        expect(write(LATE)).toBe(moment);
        expect(write(new Date(LATE))).toBe(moment);
    });

    it('has the clock of the shop', () => {
        expect(momentText(LATE)).toBe('10 juli 2027 · 00:30');
        expect(shortMomentText(LATE)).toBe('10 jul 2027 00:30');
        expect(momentText('2027-01-09T14:05:00.000Z')).toBe(
            '9 januari 2027 · 15:05',
        );
    });

    it.each(['2027-03-28', '2027-10-31', '2027-01-01', '2027-12-31'])(
        'stays on the same day at %s',
        (day) => {
            expect(shortDayText(day)).toMatch(
                new RegExp(`^${Number(day.slice(-2))} [a-z]{3} 2027$`),
            );
        },
    );

    it('has no dot after a short month', () => {
        const months = Array.from({ length: 12 }, (_, place) =>
            monthText(`2027-${String(place + 1).padStart(2, '0')}-15`),
        );
        expect(months.join(' ').replaceAll(' 2027', '')).toBe(
            'jan feb mrt apr mei jun jul aug sep okt nov dec',
        );
    });
});

describe('a number in Dutch', () => {
    it.each([
        [0, '0'],
        [1234, '1.234'],
        [-1234, '-1.234'],
        [9.5, '9,5'],
        [0.1, '0,1'],
    ])('writes %d as %s', (value, text) => {
        expect(numberText(value)).toBe(text);
    });

    it('may have its own look', () => {
        const always = { signDisplay: 'exceptZero' } as const;
        expect(numberText(50, always)).toBe('+50');
        expect(numberText(0, always)).toBe('0');
        expect(numberText(4, { minimumFractionDigits: 1 })).toBe('4,0');
    });

    it.each([
        [900, '9%'],
        [2100, '21%'],
        [950, '9,5%'],
        [1234, '12,34%'],
    ])('writes %d hundredths as %s', (hundredths, text) => {
        expect(percentText(hundredths)).toBe(text);
    });
});

describe('names in one sentence', () => {
    it.each([
        [['ei'], 'ei', 'ei'],
        [['ei', 'melk'], 'ei en melk', 'ei of melk'],
        [['ei', 'melk', 'soja'], 'ei, melk en soja', 'ei, melk of soja'],
    ])('are joined: %j', (names, all, one) => {
        expect(conjunctionText(names)).toBe(all);
        expect(disjunctionText(names)).toBe(one);
    });
});

describe('the other languages', () => {
    it.each([
        [Locale.English, 'Saturday 9 January 2027', '9 January 2027'],
        [Locale.Turkish, '9 Ocak 2027 Cumartesi', '9 Ocak 2027'],
        [Locale.Polish, 'sobota, 9 stycznia 2027', '9 stycznia 2027'],
        [Locale.German, 'Samstag, 9. Januar 2027', '9. Januar 2027'],
        [Locale.Ukrainian, 'субота, 9 січня 2027', '9 січня 2027'],
        [Locale.Arabic, 'السبت 9 يناير 2027', '9 يناير 2027'],
    ])('write a day in %s', (locale, day, date) => {
        expect(dayText(DAY, locale)).toBe(day);
        expect(dateText(DAY, locale)).toBe(date);
    });

    it.each([
        [Locale.English, 'Sat', '9 Jan'],
        [Locale.German, 'Sa', '9. Jan.'],
        [Locale.Turkish, 'Cts', '9 Oca'],
        [Locale.Arabic, 'سبت', '9 يناير'],
        [Locale.Persian, 'ش', '9 ژانویه'],
        [Locale.Polish, 'sob.', '9 sty'],
        [Locale.Ukrainian, 'сб', '9 січ.'],
    ])('write a short day in %s', (locale, weekday, date) => {
        expect(shortWeekdayText(DAY, locale)).toBe(weekday);
        expect(shortDayMonthText(DAY, locale)).toBe(date);
    });

    it('name a month on its own in its own form', () => {
        expect(monthText('2027-05-09', Locale.Ukrainian)).toBe('трав. 2027');
        expect(monthText('2027-05-09', Locale.Polish)).toBe('maj 2027');
        expect(monthText('2027-03-09', Locale.German)).toBe('Mär 2027');
    });

    it.each([
        [Locale.English, '1,234.5', '9.5%'],
        [Locale.Turkish, '1.234,5', '%9,5'],
        [Locale.Polish, '1234,5', '9,5%'],
    ])('write a number in %s', (locale, number, percent) => {
        expect(numberText(1234.5, {}, locale)).toBe(number);
        expect(percentText(950, locale)).toBe(percent);
    });

    it('use the digits 0 to 9 in Arabic', () => {
        expect(numberText(1234.5, {}, Locale.Arabic)).toMatch(/^[\d.,]+$/);
        expect(momentText(LATE, Locale.Arabic)).toContain('00:30');
    });

    it('join names with their own word', () => {
        const names = ['a', 'b'];
        expect(disjunctionText(names, Locale.Turkish)).toBe('a veya b');
        expect(conjunctionText(names, Locale.Polish)).toBe('a i b');
        expect(conjunctionText(names, Locale.German)).toBe('a und b');
    });
});
