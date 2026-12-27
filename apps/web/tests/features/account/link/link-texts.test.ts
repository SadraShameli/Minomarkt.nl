import { Locale } from '@minomarkt/shared/values/locale';
import { LinkKind, PrivacyKind } from '@minomarkt/shared/values/people';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { expect, it } from 'vitest';

import { textsOfLink } from '~/features/account/link/link-texts';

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
