import { ProblemCode } from '@minomarkt/shared/problems';
import { FormKind } from '@minomarkt/shared/values/requests';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '../../../src/lib/problem.ts';
import { checkRequest } from '../../../src/workflows/requests/check-request.ts';

const CATERING = {
    date: '10/01/2027',
    name: 'Invented Guest',
    people: '25',
    phone: '06 12 34 56 78',
    wishes: '',
};

function body(form: string, answers: object, more: object = {}) {
    return { answers, form, page: '/', proof: null, trap: '', ...more };
}

function check(sent: unknown, forms = Object.values(FormKind)) {
    try {
        return checkRequest(sent, forms);
    } catch (error) {
        return readProblem(error);
    }
}

function faults(changes: object) {
    return check(body(FormKind.Catering, { ...CATERING, ...changes }));
}

function missing(...fields: readonly object[]) {
    return { code: ProblemCode.DetailsMissing, values: { fields } };
}

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-09T22:30:00Z') });
});

afterEach(() => {
    vi.useRealTimers();
});

describe('checking a request', () => {
    it('accepts a good one, with the number of people as a number', () => {
        expect(check(body(FormKind.Catering, CATERING))).toMatchObject({
            answers: { date: '10/01/2027', people: 25 },
        });
    });

    it('takes tomorrow from the Dutch clock', () => {
        vi.setSystemTime(new Date('2027-01-09T23:30:00Z'));
        expect(faults({})).toEqual(
            missing({ fault: 'invalid', field: 'date' }),
        );
    });

    it.each(['09/01/2027', '31/02/2027', '29/02/2027', '2027-01-20', 'morgen'])(
        'refuses the date %s',
        (date) => {
            expect(faults({ date })).toEqual(
                missing({ fault: 'invalid', field: 'date' }),
            );
        },
    );

    it.each(['0', '-1', '2,5', 'tien'])('refuses %s people', (people) => {
        expect(faults({ people })).toEqual(
            missing({ fault: 'invalid', field: 'people' }),
        );
    });

    it('names every fault at once, under the name of the field', () => {
        expect(
            faults({
                date: '',
                name: 'a'.repeat(201),
                people: undefined,
                phone: '06',
                wishes: 'a'.repeat(5001),
            }),
        ).toEqual(
            missing(
                { fault: 'too_long', field: 'name', maximum: 200 },
                { fault: 'invalid', field: 'phone' },
                { fault: 'required', field: 'date' },
                { fault: 'required', field: 'people' },
                { fault: 'too_long', field: 'wishes', maximum: 5000 },
            ),
        );
    });

    it.each([
        ['', { fault: 'required', field: 'email' }],
        ['gast', { fault: 'invalid', field: 'email' }],
        [
            `${'a'.repeat(100)}@example.test`,
            { fault: 'too_long', field: 'email', maximum: 100 },
        ],
    ])('says what is wrong with the address %j', (email, fault) => {
        expect(check(body(FormKind.Newsletter, { email }))).toEqual(
            missing(fault),
        );
    });

    it('refuses a form that belongs to another address', () => {
        const newsletter = body(FormKind.Newsletter, {
            email: 'gast@example.test',
        });
        for (const sent of [newsletter, body('other', {}), null]) {
            expect(check(sent, [FormKind.Contact])).toEqual({
                code: ProblemCode.NotFound,
                values: {},
            });
        }
    });

    it('refuses a body without the hidden fields', () => {
        expect(
            check(body(FormKind.Catering, CATERING, { trap: undefined })),
        ).toEqual(missing({ fault: 'invalid', field: 'trap' }));
    });
});
