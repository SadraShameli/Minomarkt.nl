import { amountText } from '@minomarkt/shared/amounts';
import { timeOf } from '@minomarkt/shared/dates';
import { shortMomentText } from '@minomarkt/shared/format';
import { MailLimitPeriod, ProblemCode } from '@minomarkt/shared/problems';
import type {
    ProblemValues,
    ShopProblem,
} from '@minomarkt/shared/shapes/problem';
import { parseISO } from 'date-fns';

import { ORDER_STATE_NAMES } from './names.ts';
import { SALE_PROBLEM_TEXTS } from './sale-problems.ts';

type StateNow = ProblemValues<typeof ProblemCode.AlreadyDone>;

export type ProblemTexts = {
    readonly [Code in ProblemCode]: (values: ProblemValues<Code>) => string;
};

const STATE_NAMES: ReadonlyMap<string, string> = new Map(
    Object.entries(ORDER_STATE_NAMES),
);

function whoAndWhen({ at, person, state }: StateNow): string {
    const name = state === null ? undefined : STATE_NAMES.get(state);
    const details = [
        ...(name === undefined ? [] : [`De status is nu: ${name}`]),
        ...(person === null ? [] : [`door ${person}`]),
        ...(at === null ? [] : [`om ${timeOf(parseISO(at))}`]),
    ].join(', ');
    return details === ''
        ? ''
        : ` ${details.charAt(0).toUpperCase()}${details.slice(1)}.`;
}

function namesOf(named: readonly { readonly name: string }[]): string {
    return named.map(({ name }) => name).join(', ');
}

const MAIL_LIMIT_TEXTS: Readonly<Record<MailLimitPeriod, string>> = {
    [MailLimitPeriod.Day]:
        'Er zijn vandaag te veel e-mails verstuurd. Probeer het morgen opnieuw.',
    [MailLimitPeriod.Hour]:
        'Er zijn dit uur te veel e-mails verstuurd. Probeer het straks opnieuw.',
    [MailLimitPeriod.Month]:
        'Er zijn deze maand te veel e-mails verstuurd. Probeer het later opnieuw.',
};

export const PROBLEM_TEXTS: ProblemTexts = {
    ...SALE_PROBLEM_TEXTS,
    [ProblemCode.OrderingOff]: ({ reopensAt }) =>
        reopensAt === null
            ? 'Bestellen op de website staat uit.'
            : `Bestellen op de website staat uit tot ${shortMomentText(reopensAt)}.`,
    [ProblemCode.TotalChanged]: ({ newCents, oldCents }) =>
        `Het totaal is veranderd van ${amountText(oldCents)} naar ${amountText(newCents)}. Controleer het en probeer het opnieuw.`,
    [ProblemCode.CartAlreadyOrdered]: () => 'Deze bestelling is al geplaatst.',
    [ProblemCode.DetailsMissing]: () =>
        'Niet alle gegevens zijn goed ingevuld.',
    [ProblemCode.PickupNotConfirmed]: () =>
        'De afhaaltijd is nog niet bevestigd.',
    [ProblemCode.TimeMissing]: () => 'Kies eerst een afhaaltijd.',
    [ProblemCode.TimeInvalid]: () => 'Deze afhaaltijd bestaat niet.',
    [ProblemCode.TooManyAttempts]: () =>
        'Er kwamen te veel aanvragen kort na elkaar binnen. Wacht even en probeer het opnieuw.',
    [ProblemCode.PaymentUnanswered]: () =>
        'Mollie gaf geen antwoord. Controleer de betaling voordat je het opnieuw probeert.',
    [ProblemCode.RefundTooMuch]: ({ maximumCents }) =>
        `Je kunt hoogstens ${amountText(maximumCents)} terugbetalen.`,
    [ProblemCode.RefundWaiting]: () =>
        'Er loopt al een terugbetaling. Wacht tot die klaar is.',
    [ProblemCode.RefundRefused]: () =>
        'Mollie heeft de terugbetaling geweigerd. Controleer de betaling bij Mollie.',
    [ProblemCode.ChangeNotExact]: () =>
        'Deze wijziging kan niet, omdat er geld is terugbetaald terwijl de bank de betaling had teruggehaald. Annuleer de bestelling en voer haar opnieuw in.',
    [ProblemCode.NotAllowed]: () => 'Je hebt geen rechten voor deze actie.',
    [ProblemCode.NeedsConfirmation]: ({ expiresAt }) =>
        `Bevestig deze actie eerst. Dat kan tot ${timeOf(parseISO(expiresAt))}.`,
    [ProblemCode.ConfirmationUsed]: () =>
        'Deze bevestiging is al gebruikt. Er is niets nog een keer uitgevoerd.',
    [ProblemCode.ConfirmationExpired]: () =>
        'Deze bevestiging is verlopen. Er is niets veranderd.',
    [ProblemCode.AlreadyDone]: (now) => `Dit was al gedaan.${whoAndWhen(now)}`,
    [ProblemCode.NotPossibleNow]: (now) => `Dit kan nu niet.${whoAndWhen(now)}`,
    [ProblemCode.ChangedMeanwhile]: ({ start, ...now }) =>
        start === null
            ? `Dit is intussen veranderd.${whoAndWhen(now)}`
            : `De afhaaltijd is al veranderd naar ${timeOf(parseISO(start))}.`,
    [ProblemCode.StockChanged]: ({ name, now }) =>
        now === null
            ? `De voorraad van ${name} wordt intussen niet meer geteld.`
            : `Intussen is de voorraad van ${name} ${now}.`,
    [ProblemCode.StillUsed]: ({ by }) =>
        `Dit wordt nog gebruikt door ${namesOf(by)}.`,
    [ProblemCode.ConditionCircle]: ({ groups }) =>
        `Deze keuzegroepen wachten op elkaar: ${namesOf(groups)}.`,
    [ProblemCode.LinkUsed]: () => 'Deze link is al gebruikt.',
    [ProblemCode.LinkExpired]: () => 'Deze link is verlopen.',
    [ProblemCode.LinkUnknown]: () => 'Deze link werkt niet.',
    [ProblemCode.SignInFailed]: () => 'Inloggen is niet gelukt.',
    [ProblemCode.NotVerified]: () =>
        'De controle of je geen robot bent is niet gelukt.',
    [ProblemCode.WrongPassword]: () => 'Het wachtwoord klopt niet.',
    [ProblemCode.PasswordTooShort]: ({ minimum }) =>
        `Het wachtwoord heeft minstens ${minimum} tekens nodig.`,
    [ProblemCode.AddressInUse]: () => 'Dit e-mailadres is al in gebruik.',
    [ProblemCode.AddressBlocked]: () =>
        'Er gaat geen mail uit, want dit e-mailadres is geblokkeerd. Geef het adres vrij of vul een ander adres in.',
    [ProblemCode.GoogleInUse]: () =>
        'Dit Google-account hoort al bij een ander account.',
    [ProblemCode.GoogleUnconfirmed]: () =>
        'Google heeft dit e-mailadres niet bevestigd.',
    [ProblemCode.SecondStepNeeded]: () =>
        'Log eerst in het dashboard in met de tweede stap.',
    [ProblemCode.MailLimit]: ({ period }) => MAIL_LIMIT_TEXTS[period],
    [ProblemCode.MessageOff]: () =>
        'Dit bericht staat uit bij de instellingen.',
    [ProblemCode.PostcodeInvalid]: () => 'Deze postcode klopt niet.',
    [ProblemCode.PostcodeUnknown]: () => 'Dit adres is niet gevonden.',
    [ProblemCode.PostcodeUnavailable]: () =>
        'Adressen opzoeken werkt nu niet. Probeer het later opnieuw.',
    [ProblemCode.NotFound]: () => 'Dit is niet gevonden.',
    [ProblemCode.Busy]: () =>
        'Iemand anders is hier net mee bezig. Probeer het zo opnieuw.',
};

export function problemText({ code, values }: ShopProblem): string {
    const write = PROBLEM_TEXTS[code] as (
        known: ShopProblem['values'],
    ) => string;
    return write(values);
}
