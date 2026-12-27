import type { LinkView } from '@minomarkt/shared/shapes/sign-in';
import { LinkKind, PrivacyKind } from '@minomarkt/shared/values/people';

export interface LinkTexts {
    readonly button: string;
    readonly showsPrivacy: boolean;
    readonly text: string;
    readonly title: string;
}

type LinkLook = Pick<LinkView, 'kind' | 'newAccount' | 'privacyKind'>;

const SIGN_IN: LinkTexts = {
    button: 'Inloggen',
    showsPrivacy: false,
    text: 'Je logt in als',
    title: 'Inloggen',
};

const NEW_ACCOUNT: LinkTexts = {
    button: 'Account aanmaken',
    showsPrivacy: true,
    text: 'Je maakt een account aan voor',
    title: 'Account aanmaken',
};

const COPY: LinkTexts = {
    button: 'Kopie aanvragen',
    showsPrivacy: false,
    text: 'Je vraagt een kopie aan van de gegevens in je account.',
    title: 'Kopie van je gegevens',
};

const ERASE: LinkTexts = {
    button: 'Account verwijderen',
    showsPrivacy: false,
    text: 'We verwijderen je account. Dit kun je niet ongedaan maken. De bedragen en gerechten van je bestellingen bewaren we 7 jaar voor de belasting, zonder je naam en contactgegevens.',
    title: 'Account verwijderen',
};

export function textsOfLink({
    kind,
    newAccount,
    privacyKind,
}: LinkLook): LinkTexts | null {
    switch (kind) {
        case LinkKind.SignIn: {
            return newAccount ? NEW_ACCOUNT : SIGN_IN;
        }
        case LinkKind.ClaimOrders: {
            return {
                button: 'Bevestigen',
                showsPrivacy: false,
                text: 'We voegen je eerdere bestellingen toe aan je account zodra je dit adres bevestigt:',
                title: 'E-mailadres bevestigen',
            };
        }
        case LinkKind.EmailChange: {
            return {
                button: 'Bevestigen',
                showsPrivacy: false,
                text: 'Dit wordt het nieuwe e-mailadres van je account:',
                title: 'E-mailadres bevestigen',
            };
        }
        case LinkKind.EmailUndo: {
            return {
                button: 'Dit was ik niet',
                showsPrivacy: false,
                text: 'We zetten je oude e-mailadres terug en loggen alle apparaten uit. Daarna kies je een nieuw wachtwoord.',
                title: 'Was jij dit niet?',
            };
        }
        case LinkKind.Privacy: {
            return privacyKind === PrivacyKind.Erase ? ERASE : COPY;
        }
        default: {
            return null;
        }
    }
}
