import { AccountPlace } from '@minomarkt/shared/shapes/sign-in';
import { describe, expect, it } from 'vitest';

import {
    readTarget,
    writeTarget,
} from '../../../src/workflows/account/ask-sign-in-link.ts';

const EMAIL = 'noor@example.test';

describe('what a sign-in link remembers', () => {
    it.each(Object.values(AccountPlace))('comes back for %s', (returnTo) => {
        const target = { email: EMAIL, returnTo };
        expect(readTarget(writeTarget(target))).toEqual(target);
    });

    it.each([null, '', EMAIL, 'dashboard:', `//evil.example.test:${EMAIL}`])(
        'is nothing for %j',
        (target) => {
            expect(readTarget(target)).toBeNull();
        },
    );
});
