import { describe, expect, it } from 'vitest';

import { google } from '../../../src/api/rules/google.ts';
import { Access } from '../../../src/api/rules/types.ts';

describe('the addresses of Google', () => {
    it('are for the owner only', () => {
        expect(new Set(google.rules.map(({ role }) => role))).toEqual(
            new Set([Access.Owner]),
        );
    });
});
