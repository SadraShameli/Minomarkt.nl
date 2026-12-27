import { expect, it } from 'vitest';

import { AccountMoment } from '~/components/problem-text/account';
import {
    askedMoment,
    linkPageOf,
    readMailLink,
} from '~/features/account/link/link-address';

const SITE = 'https://shop.example.test';

it.each([
    ['mino_auth', AccountMoment.SignIn],
    ['mino_email_link', AccountMoment.EmailChange],
    ['mino_email_undo', AccountMoment.EmailUndo],
    ['code', null],
])('reads the code under the name %s', (name, moment) => {
    const link = readMailLink(
        new URLSearchParams({ [name]: 'invented', utm: 'mail' }),
    );
    expect(link).toEqual({ code: 'invented', moment });
    const page = new URL(linkPageOf(moment), SITE);
    expect(page.href).not.toContain('invented');
    expect(askedMoment(page.searchParams.get('soort'))).toBe(moment);
});

it.each(['', 'code=', `code=${'x'.repeat(501)}`, 'other=1'])(
    'finds no code in "%s"',
    (query) => {
        expect(readMailLink(new URLSearchParams(query))).toBeNull();
    },
);
