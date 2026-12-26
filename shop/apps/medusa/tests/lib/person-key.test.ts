import { describe, expect, it } from 'vitest';

import { personKeys } from '../../src/lib/person-key.ts';

const KEY = 'invented-key-with-enough-characters';
const OTHER_KEY = 'another-key-with-enough-characters';
const EMAIL_KEY =
    '41780288f58cbab01be0f1151e74c4e7e1ba885db8e336d9b21c83c970b59a0d';
const PHONE_KEY =
    '61efba41395daa81a628de411f9d90048ccb97f93c7647546140b800c3d675e2';

describe('personKeys', () => {
    it.each(['gast@example.test', '  Gast@Example.TEST\n'])(
        'gives %j the hash of the old shop',
        (email) => {
            expect(personKeys({ email }, KEY)).toEqual({ emailKey: EMAIL_KEY });
        },
    );

    it.each(['+31612345678', '06 12 34 56 78', '0031612345678'])(
        'gives %s the hash of its one form',
        (phone) => {
            expect(personKeys({ phone }, KEY)).toEqual({ phoneKey: PHONE_KEY });
        },
    );

    it('gives both keys', () => {
        expect(
            personKeys(
                { email: 'gast@example.test', phone: '0612345678' },
                KEY,
            ),
        ).toEqual({ emailKey: EMAIL_KEY, phoneKey: PHONE_KEY });
    });

    it.each([
        {},
        { email: null, phone: null },
        { email: '', phone: '' },
        { email: '   ', phone: '06' },
    ])('gives no key for %j', (person) => {
        expect(personKeys(person, KEY)).toEqual({});
    });

    it('gives another hash with another key', () => {
        expect(
            personKeys({ email: 'gast@example.test' }, OTHER_KEY).emailKey,
        ).not.toBe(EMAIL_KEY);
    });
});
