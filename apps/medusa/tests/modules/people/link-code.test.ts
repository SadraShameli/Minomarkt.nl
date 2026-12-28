import { createHash } from 'node:crypto';

import { LinkKind } from '@minomarkt/shared/values/people';
import { describe, expect, it } from 'vitest';

import {
    hashLinkCode,
    makeLinkCode,
    parameterOf,
} from '~/modules/people/link-code';

const CODE = 'ab'.repeat(32);

describe('the code of a link', () => {
    it.each([
        [LinkKind.SignIn, 'inloggen'],
        [LinkKind.EmailChange, 'adres'],
        [LinkKind.EmailUndo, 'herstel'],
        [LinkKind.SetPassword, 'code'],
    ])('stands in the address of %s under the name %s', (kind, name) => {
        expect(parameterOf(kind)).toBe(name);
    });

    it('is kept as a hash with its kind', () => {
        const kind = LinkKind.SignIn;
        expect(hashLinkCode(kind, CODE)).toBe(
            createHash('sha256').update(`${kind}${CODE}`).digest('hex'),
        );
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
