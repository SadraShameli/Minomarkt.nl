import { ProblemCode } from '@minomarkt/shared/problems';
import { Locale } from '@minomarkt/shared/values/locale';
import { LinkKind, PrivacyKind } from '@minomarkt/shared/values/people';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { expect, it } from 'vitest';

import { AccountMoment } from '~/components/problem-text/account';
import { deadLinkText, textsOfLink } from '~/features/account/link/link-texts';

const t = translatorIn(Locale.Dutch, 'link');
const PLAIN = { newAccount: false, privacyKind: null };

it.each([
    [{ ...PLAIN, kind: LinkKind.SignIn }, 'Inloggen', 'Inloggen'],
    [
        { ...PLAIN, kind: LinkKind.SignIn, newAccount: true },
        'Account aanmaken',
        'Account aanmaken',
    ],
    [
        { ...PLAIN, kind: LinkKind.ClaimOrders },
        'E-mailadres bevestigen',
        'Bevestigen',
    ],
    [
        { ...PLAIN, kind: LinkKind.EmailChange },
        'E-mailadres bevestigen',
        'Bevestigen',
    ],
    [
        { ...PLAIN, kind: LinkKind.EmailUndo },
        'Was jij dit niet?',
        'Dit was ik niet',
    ],
    [
        { ...PLAIN, kind: LinkKind.Privacy, privacyKind: PrivacyKind.Copy },
        'Kopie van je gegevens',
        'Kopie aanvragen',
    ],
    [
        { ...PLAIN, kind: LinkKind.Privacy, privacyKind: PrivacyKind.Erase },
        'Account verwijderen',
        'Account verwijderen',
    ],
])('has a page for %o', (link, title, button) => {
    expect(textsOfLink(t, link)).toMatchObject({ button, title });
});

it('leaves the links of other pages alone', () => {
    expect(textsOfLink(t, { ...PLAIN, kind: LinkKind.StockAlert })).toBeNull();
});

it.each([
    [AccountMoment.SignIn, 'link_used', 'Deze inloglink is al gebruikt.'],
    [AccountMoment.SignIn, 'link_expired', 'Deze inloglink is verlopen.'],
    [AccountMoment.SignIn, 'link_unknown', 'Deze inloglink is ongeldig'],
    [AccountMoment.EmailChange, 'link_used', 'Je e-mailadres staat bij'],
    [AccountMoment.EmailChange, 'link_expired', 'Vul je nieuwe e-mailadres'],
    [AccountMoment.EmailUndo, 'link_unknown', 'Neem contact op.'],
    [AccountMoment.Privacy, 'link_used', 'Deze link is ongeldig of al'],
] as const)('says why a link of %s is dead: %s', (moment, code, text) => {
    expect(deadLinkText(t, { code, values: {} }, moment)).toContain(text);
});

it('leaves other refusals to their own texts', () => {
    const busy = { code: ProblemCode.Busy, values: {} } as const;
    expect(deadLinkText(t, busy, AccountMoment.SignIn)).toBeNull();
});
