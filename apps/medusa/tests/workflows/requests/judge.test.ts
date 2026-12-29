import type { RequestInput } from '@minomarkt/shared/shapes/requests';
import { FormKind, RequestBox } from '@minomarkt/shared/values/requests';
import { describe, expect, it } from 'vitest';

import { judgeRequest } from '~/workflows/requests/judge';

function makeInput(changes: Partial<RequestInput> = {}): RequestInput {
    return {
        answers: { email: 'gast@example.test' },
        form: FormKind.Newsletter,
        isProven: true,
        page: '/',
        trap: '',
        ...changes,
    } as RequestInput;
}

describe('judging a request', () => {
    it.each([
        ['a proven one is real', {}, RequestBox.Active],
        [
            'an unproven one is checked',
            { isProven: false },
            RequestBox.Doubtful,
        ],
        ['a filled trap is spam', { trap: 'filled' }, RequestBox.Spam],
        [
            'a filled trap stays spam without a proof',
            { isProven: false, trap: 'filled' },
            RequestBox.Spam,
        ],
        ['a trap of spaces is empty', { trap: '  ' }, RequestBox.Active],
    ])('%s', (_case, changes, box) => {
        expect(judgeRequest({ input: makeInput(changes) })).toEqual({ box });
    });
});
