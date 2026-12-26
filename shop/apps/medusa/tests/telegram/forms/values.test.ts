import { describe, expect, it } from 'vitest';

import {
    type AskedField,
    FieldKind,
    hintOf,
    isStopWord,
    readAnswer,
    readDay,
    readTime,
} from '../../../src/telegram/forms/values.ts';

const NOW = new Date('2027-01-09T23:30:00.000Z');

function valueOf(field: AskedField, text: string) {
    const answer = readAnswer(field, text, NOW);
    return answer.isValid ? answer.value : 'invalid';
}

describe('a day', () => {
    it.each([
        ['vandaag', '2027-01-10'],
        ['Morgen', '2027-01-11'],
        ['overmorgen', '2027-01-12'],
        ['2027-01-03', '2027-01-03'],
        ['31-12', '2027-12-31'],
        ['31-12-2027', '2027-12-31'],
        ['31/12', '2027-12-31'],
        ['3-10', '2027-10-03'],
        ['9-1', '2028-01-09'],
        ['10-1', '2027-01-10'],
        ['29-2', '2028-02-29'],
        ['30-2', null],
        ['2027-02-29', null],
        ['32-1', null],
        ['gisteren', null],
    ])('%s is %s', (text, day) => {
        expect(readDay(text, NOW)).toBe(day);
    });
});

describe('a time', () => {
    it.each([
        ['17:30', '17:30'],
        ['17.30', '17:30'],
        ['1730', '17:30'],
        ['9:05', '09:05'],
        ['24:00', null],
        ['17:60', null],
        ['17', null],
    ])('%s is %s', (text, time) => {
        expect(readTime(text)).toBe(time);
    });
});

describe('amounts and numbers', () => {
    it.each([
        ['7,50', 750],
        ['€ 7.5', 750],
        ['15', 1500],
        ['0,05', 5],
        ['7,505', 'invalid'],
        ['-5', 'invalid'],
    ])('the amount %s is %s cents', (text, cents) => {
        expect(valueOf({ kind: FieldKind.Amount }, text)).toBe(cents);
    });

    it.each([
        ['10%', { percent: 10 }],
        ['12,5 %', { percent: 12.5 }],
        ['12,05%', { percent: 12.05 }],
        ['7,50', { amountCents: 750 }],
        ['veel', 'invalid'],
    ])('the discount %s', (text, discount) => {
        expect(valueOf({ kind: FieldKind.Discount }, text)).toEqual(discount);
    });

    it.each([
        ['50', 50],
        ['+50', 50],
        ['-20', -20],
        ['1,5', 'invalid'],
    ])('the whole number %s is %s', (text, number) => {
        expect(valueOf({ kind: FieldKind.Whole }, text)).toBe(number);
    });
});

describe('words', () => {
    it.each(['-', 'geen', 'Leeg', 'nee', 'overslaan', 'nvt', ' '])(
        '"%s" skips only what may be skipped',
        (word) => {
            const kind = FieldKind.Text;
            expect(valueOf({ isOptional: true, kind }, word)).toBeNull();
            expect(valueOf({ kind }, word)).toBe('invalid');
        },
    );

    it.each(['stop', 'Annuleer', 'annuleren ', 'CANCEL'])(
        '"%s" ends a form',
        (word) => {
            expect(isStopWord(word)).toBe(true);
        },
    );

    it('has a limit, named in the hint', () => {
        const field = { kind: FieldKind.Text, longest: 3 };
        expect(valueOf(field, 'abc')).toBe('abc');
        expect(valueOf(field, 'abcd')).toBe('invalid');
        expect(hintOf(field)).toBe('tekst van maximaal 3 tekens');
        expect(hintOf({ kind: FieldKind.Time })).toContain('17:30');
    });
});
