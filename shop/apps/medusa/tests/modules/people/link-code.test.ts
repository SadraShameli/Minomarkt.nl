import { createHash } from 'node:crypto';

import { LinkKind } from '@minomarkt/shared/values/people';
import { describe, expect, it } from 'vitest';

import {
    hashLinkCode,
    makeLinkCode,
    parameterOf,
} from '../../../src/modules/people/link-code.ts';

const CODE = 'ab'.repeat(32);

describe('the code of a link', () => {
    it.each([
        [LinkKind.SignIn, 'mino_auth'],
        [LinkKind.EmailChange, 'mino_email_link'],
        [LinkKind.EmailUndo, 'mino_email_undo'],
    ])('keeps the hash and name of the old shop for %s', (kind, name) => {
        expect(hashLinkCode(kind, CODE)).toBe(
            createHash('sha256').update(`${name}${CODE}`).digest('hex'),
        );
        expect(parameterOf(kind)).toBe(name);
    });

    it('has another hash for every kind', () => {
        const kinds = Object.values(LinkKind);
        const hashes = kinds.map((kind) => hashLinkCode(kind, CODE));
        expect(new Set(hashes).size).toBe(kinds.length);
    });

    it('is new every time', () => {
        const code = makeLinkCode();
        expect(code).toMatch(/^[a-f0-9]{64}$/);
        expect(makeLinkCode()).not.toBe(code);
    });
});
