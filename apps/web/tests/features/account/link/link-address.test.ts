import { expect, it } from 'vitest';

import { AccountMoment } from '~/components/problem-text/account';
import { askedMoment, linkPageOf } from '~/features/account/link/link-address';
import { readMailLink } from '~/features/account/link/mail-link';

const SITE = 'https://shop.example.test';

it.each([
    ['inloggen', AccountMoment.SignIn],
    ['adres', AccountMoment.EmailChange],
    ['herstel', AccountMoment.EmailUndo],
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
