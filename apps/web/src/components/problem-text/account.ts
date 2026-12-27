import { LimitName, LIMITS, LimitText } from '@minomarkt/shared/limits';
import {
    MailLimitPeriod,
    ProblemCode,
    type ShopProblem,
} from '@minomarkt/shared/problems';
import { LinkKind } from '@minomarkt/shared/values/people';

export const AccountMoment = {
    ClaimOrders: LinkKind.ClaimOrders,
    EmailChange: LinkKind.EmailChange,
    EmailUndo: LinkKind.EmailUndo,
    Google: 'google',
    Privacy: LinkKind.Privacy,
    SetPassword: LinkKind.SetPassword,
    SignIn: LinkKind.SignIn,
} as const;

export type AccountMoment = (typeof AccountMoment)[keyof typeof AccountMoment];

const ASK_LATER = 'Te veel aanvragen. Probeer het later opnieuw.';
const NO_MAIL_TODAY =
    'We kunnen vandaag geen e-mails voor accounts versturen. Probeer het morgen opnieuw.';

const DAY_LIMITS: Readonly<Partial<Record<AccountMoment, string>>> = {
    [AccountMoment.SetPassword]:
        'We kunnen vandaag bijna geen e-mails voor accounts versturen. Komt er geen e-mail, probeer het dan morgen opnieuw.',
    [AccountMoment.SignIn]:
        'We kunnen je vandaag geen inloglink mailen. Log in met je wachtwoord of met Google, of probeer het morgen opnieuw.',
};

const DEAD_LINK = 'Deze link is ongeldig of al gebruikt. Vraag een nieuwe aan.';

function dayLimitText(moment: AccountMoment): string {
    return DAY_LIMITS[moment] ?? NO_MAIL_TODAY;
}

function attemptsText(name: string, moment: AccountMoment): string {
    if (name === LimitName.MagicLinkIpDay) {
        return dayLimitText(moment);
    }
    const limit = Object.values(LimitName).find((known) => known === name);
    switch (limit && LIMITS[limit].text) {
        case LimitText.AccountMail: {
            return dayLimitText(moment);
        }
        case LimitText.SignIn: {
            return 'Te veel inlogpogingen. Probeer het over een paar minuten opnieuw.';
        }
        default: {
            return ASK_LATER;
        }
    }
}

export function accountProblemText(
    problem: ShopProblem,
    moment: AccountMoment,
): string | null {
    switch (problem.code) {
        case ProblemCode.LinkExpired:
        case ProblemCode.LinkUnknown:
        case ProblemCode.LinkUsed: {
            return DEAD_LINK;
        }
        case ProblemCode.SignInFailed: {
            return moment === AccountMoment.Google
                ? 'Inloggen met Google is niet gelukt. Probeer het opnieuw of kies een andere manier.'
                : 'Dit e-mailadres of wachtwoord klopt niet. Je kunt ook inloggen met een link per e-mail of met Google.';
        }
        case ProblemCode.WrongPassword: {
            return 'Dit wachtwoord klopt niet. Probeer het opnieuw.';
        }
        case ProblemCode.PasswordTooShort: {
            return `Gebruik minimaal ${problem.values.minimum} tekens.`;
        }
        case ProblemCode.AddressInUse: {
            return moment === AccountMoment.Google
                ? 'Er is al een account met dit e-mailadres. Log in met een link per e-mail, dan koppel je Google daarna bij je gegevens.'
                : 'Dit e-mailadres hoort al bij een ander account. Je e-mailadres is niet gewijzigd.';
        }
        case ProblemCode.GoogleInUse: {
            return 'Dit Google-account hoort al bij een ander account.';
        }
        case ProblemCode.GoogleUnconfirmed: {
            return 'Google heeft geen geverifieerd e-mailadres doorgegeven.';
        }
        case ProblemCode.SecondStepNeeded: {
            return 'Log in op het adres voor medewerkers.';
        }
        case ProblemCode.MailLimit: {
            return problem.values.period === MailLimitPeriod.Day
                ? dayLimitText(moment)
                : ASK_LATER;
        }
        case ProblemCode.MessageOff: {
            return moment === AccountMoment.SignIn
                ? 'We kunnen nu geen inloglink mailen. Log in met je wachtwoord of met Google.'
                : 'We kunnen deze e-mail nu niet versturen. Neem contact met ons op.';
        }
        case ProblemCode.TooManyAttempts: {
            return attemptsText(problem.values.limit, moment);
        }
        case ProblemCode.PostcodeInvalid: {
            return 'Ongeldige postcode.';
        }
        case ProblemCode.PostcodeUnknown: {
            return 'Adres niet gevonden.';
        }
        case ProblemCode.PostcodeUnavailable: {
            return 'Adressen zoeken werkt nu niet. Vul je straat en plaats zelf in.';
        }
        default: {
            return null;
        }
    }
}
