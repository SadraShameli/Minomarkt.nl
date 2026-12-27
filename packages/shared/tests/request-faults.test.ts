import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cleanPhone } from '../src/phone.ts';
import { dayOfTyped } from '../src/request-days.ts';
import { requestFaults, type TypedAnswers } from '../src/request-faults.ts';
import { FormKind } from '../src/values/requests.ts';

const ANSWERS = {
    date: '10/01/2027',
    name: 'Invented Guest',
    people: '25',
    phone: '06 12 34 56 78',
    wishes: '',
};

function faultsOf(answers: TypedAnswers) {
    return requestFaults(FormKind.Catering, answers, cleanPhone);
}

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-09T22:30:00Z') });
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the faults of a form', () => {
    it('are none for good answers, as text and as numbers', () => {
        expect(faultsOf(ANSWERS)).toEqual([]);
        expect(faultsOf({ ...ANSWERS, people: 25 })).toEqual([]);
    });

    it('name every required field of an empty form, in its order', () => {
        expect(faultsOf({}).map(({ field }) => field)).toEqual([
            'name',
            'phone',
            'date',
            'people',
        ]);
    });

    it('name a phone number that cannot be one', () => {
        expect(faultsOf({ ...ANSWERS, phone: '12' })).toEqual([
            { fault: 'invalid', field: 'phone' },
        ]);
    });

    it.each([
        ['31/01/2027', '2027-01-31'],
        ['31/04/2027', null],
        ['2027-01-31', null],
        ['', null],
    ])('read the typed date %j as %j', (typed, day) => {
        expect(dayOfTyped(typed)).toBe(day);
    });
});
