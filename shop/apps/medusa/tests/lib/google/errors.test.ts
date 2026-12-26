import { expect, it } from 'vitest';

import {
    asGoogleFault,
    GoogleFault,
} from '../../../src/lib/google/errors.ts';

it.each([
    [503, GoogleFault.Busy],
    [404, GoogleFault.Refused],
])('knows the answer %i of Google without any text', (status, fault) => {
    expect(asGoogleFault('read', { response: { status } })).toMatchObject({
        fault,
        status,
    });
});

it('calls only silence no answer', () => {
    expect(asGoogleFault('read', new Error('Away'))).toMatchObject({
        fault: GoogleFault.NoAnswer,
        status: null,
    });
});
