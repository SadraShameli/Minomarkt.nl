import { describe, expect, it } from 'vitest';

import { describeError } from '../../src/lib/describe-error.ts';

const SECRET = 'anna@example.test';

function thrown(name: string, details: object = {}, place = ''): Error {
    const error = Object.assign(new Error(`${SECRET} was refused`), {
        name,
        ...details,
    });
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
        [thrown('DatabaseError', { code: '42703' }), 'DatabaseError 42703'],
        [thrown('Error', { type: 'not_found' }), 'Error not_found'],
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
        expect(describeError(new AggregateError(errors))).toMatch(
            /Error 404; 2 more$/,
        );
    });
});
