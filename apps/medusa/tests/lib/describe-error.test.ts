import { describe, expect, it } from 'vitest';

import { describeError } from '~/lib/describe-error';

const SECRET = 'anna@example.test';

class NamedError extends Error {
    constructor(override readonly name: string) {
        super(`${SECRET} was refused`);
    }
}

function thrown(name: string, details: object = {}, place = ''): Error {
    const error = Object.assign(new NamedError(name), details);
    error.stack = [
        `${name}: ${SECRET} was refused`,
        '    at query (/x/shop/node_modules/pg/packages/lib/a.js:9:1)',
        ...(place === '' ? [] : [`    at run (/x/shop/${place}:5)`]),
    ].join('\n');
    return error;
}

describe('one error', () => {
    it.each([
        [thrown('TypeError'), 'TypeError'],
        [thrown('Error', { status: 503 }), 'Error 503'],
        [thrown('GrammyError', { error_code: 429 }), 'GrammyError 429'],
        [thrown('DatabaseError', { code: '42703' }), 'DatabaseError 42703'],
        [thrown('Error', { type: 'not_found' }), 'Error not_found'],
        [
            thrown('Error', {
                code: 'shop:payment_unanswered',
                type: 'not_allowed',
            }),
            'Error shop:payment_unanswered',
        ],
        [{ message: SECRET, name: 'RangeError' }, 'RangeError'],
        [SECRET, 'Unknown error'],
        [null, 'Unknown error'],
    ])('is named by its kind, %#', (error, text) => {
        expect(describeError(error)).toBe(text);
    });

    it('never shows a name or code that holds a text', () => {
        expect(describeError(thrown(SECRET, { code: SECRET }))).toBe('Error');
    });
});

describe('a refusal of the shop', () => {
    it('is named with the place that asked for it', () => {
        const refusal = thrown('Error', { code: 'shop:busy' });
        refusal.stack = [
            'Error: {}',
            '    at throwProblem (/x/shop/apps/medusa/src/lib/problem.ts:27:15)',
            '    at pay (/x/shop/apps/medusa/src/workflows/pay.ts:9:1)',
        ].join('\n');
        expect(
            describeError(new AggregateError([refusal], 'invented faults')),
        ).toBe(
            'AggregateError: Error shop:busy at medusa/src/workflows/pay.ts:9',
        );
    });
});

describe('several errors together', () => {
    it('are named with their own place, each once', () => {
        const first = thrown('TypeError', {}, 'apps/medusa/src/jobs/a.ts:12');
        const second = thrown('Error', { status: 401 });
        const text = describeError(
            new AggregateError(
                [first, new AggregateError([first, second], SECRET)],
                SECRET,
            ),
        );
        expect(text).toBe(
            'AggregateError: TypeError at medusa/src/jobs/a.ts:12; Error 401',
        );
        expect(text).not.toContain(SECRET);
    });

    it('stay short', () => {
        const errors = [400, 401, 402, 403, 404, 405, 406].map((status) =>
            thrown('Error', { status }),
        );
        expect(
            describeError(new AggregateError(errors, 'invented faults')),
        ).toMatch(/Error 404; 2 more$/);
    });
});
