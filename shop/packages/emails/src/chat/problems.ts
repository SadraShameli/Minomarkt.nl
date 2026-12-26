import { parseISO } from 'date-fns';

import { timeOf } from '@minomarkt/shared/dates';
import {
    CouponAddress,
    CouponMoment,
    MailLimitPeriod,
    ProblemCode,
    type ProblemValues,
    type ShopProblem,
} from '@minomarkt/shared/problems';

import { amountText, dayText } from '../lib/dutch.ts';
import { ORDER_STATE_NAMES } from '../lib/names.ts';
import { Notice, shortMomentText } from './texts.ts';

type StateNow = ProblemValues<typeof ProblemCode.AlreadyDone>;

type Texts = {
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

function pieces(count: number): string {
    return count === 1 ? '1 stuk' : `${count} stuks`;
}

function namesOf(named: readonly { readonly name: string }[]): string {
    return named.map(({ name }) => name).join(', ');
}

const TEXTS: Texts = {
    [ProblemCode.OrderingOff]: ({ reopensAt }) =>
        reopensAt === null
            ? 'Bestellen op de website staat uit.'
            : `Bestellen op de website staat uit tot ${shortMomentText(reopensAt)}.`,
    [ProblemCode.TotalChanged]: ({ newCents, oldCents }) =>
        `Het totaal is veranderd van ${amountText(oldCents)} naar ${amountText(newCents)}. Controleer het en probeer het opnieuw.`,
    [ProblemCode.CartEmpty]: () => 'Er staan geen gerechten in deze bestelling.',
    [ProblemCode.CartAlreadyOrdered]: () => 'Deze bestelling is al geplaatst.',
    [ProblemCode.DetailsMissing]: () =>
        'Niet alle gegevens zijn goed ingevuld. Controleer je antwoorden.',
    [ProblemCode.InvalidPhone]: () => 'Dit telefoonnummer klopt niet.',
    [ProblemCode.InvalidEmail]: () => 'Dit e-mailadres klopt niet.',
    [ProblemCode.PickupNotConfirmed]: () =>
        'De afhaaltijd is nog niet bevestigd.',
    [ProblemCode.TimeMissing]: () => 'Kies eerst een afhaaltijd.',
    [ProblemCode.TimeInvalid]: () => 'Deze afhaaltijd bestaat niet.',
    [ProblemCode.TimeFull]: ({ day, end, start }) =>
        `De afhaaltijd ${start}–${end} op ${dayText(day)} is vol.`,
    [ProblemCode.TimeNotOffered]: ({ day, end, start }) =>
        `De afhaaltijd ${start}–${end} op ${dayText(day)} kan niet worden gekozen.`,
    [ProblemCode.DayClosed]: ({ day }) =>
        `Op ${dayText(day)} is afhalen gesloten.`,
    [ProblemCode.PreorderOtherDay]: ({ day, dish }) =>
        `${dish.name} kan alleen worden afgehaald op ${dayText(day)}.`,
    [ProblemCode.PreorderTooLate]: ({ deadline, dish }) =>
        `${dish.name} kon worden besteld tot ${shortMomentText(deadline)}.`,
    [ProblemCode.NoTimeLeft]: () => 'Er is geen afhaaltijd meer vrij.',
    [ProblemCode.DishOff]: ({ dish }) =>
        `${dish.name} staat uit op de website.`,
    [ProblemCode.ChoiceOff]: ({ choice, dish }) =>
        `${choice.name} bij ${dish.name} staat uit op de website.`,
    [ProblemCode.ChoiceRequired]: ({ dish, group }) =>
        `Kies nog ${group.name} bij ${dish.name}.`,
    [ProblemCode.ChoiceTooFew]: ({ dish, group, minimum }) =>
        `Kies minstens ${minimum} bij ${group.name} van ${dish.name}.`,
    [ProblemCode.ChoiceTooMany]: ({ dish, group, maximum }) =>
        `Kies hoogstens ${maximum} bij ${group.name} van ${dish.name}.`,
    [ProblemCode.NotEnoughStock]: ({ item, left }) =>
        left === 0
            ? `${item.name} is uitverkocht.`
            : `Van ${item.name} zijn er nog ${pieces(left)}.`,
    [ProblemCode.HasYourAllergen]: ({ allergens, dish }) =>
        `Let op: ${dish.name} bevat ${allergens.map(({ name }) => name).join(', ')}.`,
    [ProblemCode.PackageIncomplete]: ({ package: { name } }) =>
        `Het pakket ${name} is niet compleet.`,
    [ProblemCode.DishGone]: ({ dish }) => `${dish.name} bestaat niet meer.`,
    [ProblemCode.LineGone]: () => 'Dit gerecht staat niet meer in de bestelling.',
    [ProblemCode.PackageGone]: () =>
        'Dit pakket staat niet meer in de bestelling.',
    [ProblemCode.TooManyItems]: ({ maximum }) =>
        `Er passen hoogstens ${pieces(maximum)} in een bestelling.`,
    [ProblemCode.TooManyOfDish]: ({ dish, maximum }) =>
        `Van ${dish.name} kunnen er hoogstens ${pieces(maximum)} in een bestelling.`,
    [ProblemCode.TooHeavy]: ({ maximumKg }) =>
        `Deze bestelling is zwaarder dan ${maximumKg} kg.`,
    [ProblemCode.TooManyAttempts]: () => Notice.TooMany,
    [ProblemCode.CouponUnknown]: ({ code }) =>
        `De kortingscode ${code} bestaat niet.`,
    [ProblemCode.CouponExpired]: ({ code, moment }) =>
        moment === CouponMoment.Before
            ? `De kortingscode ${code} geldt nog niet.`
            : `De kortingscode ${code} is verlopen.`,
    [ProblemCode.CouponMinimum]: ({ amountCents, code }) =>
        `De kortingscode ${code} geldt vanaf ${amountText(amountCents)}.`,
    [ProblemCode.CouponMaximum]: ({ amountCents, code }) =>
        `De kortingscode ${code} geldt tot ${amountText(amountCents)}.`,
    [ProblemCode.CouponUsed]: ({ code }) =>
        `De kortingscode ${code} is al gebruikt.`,
    [ProblemCode.CouponStandsAlone]: ({ code }) =>
        `De kortingscode ${code} kan niet samen met een andere code.`,
    [ProblemCode.CouponNotForThese]: ({ code }) =>
        `De kortingscode ${code} geldt niet voor deze gerechten.`,
    [ProblemCode.CouponNotForAll]: ({ code }) =>
        `De kortingscode ${code} geldt niet voor alle gerechten in deze bestelling.`,
    [ProblemCode.CouponNotOnOffer]: ({ code }) =>
        `De kortingscode ${code} geldt niet voor gerechten in de aanbieding.`,
    [ProblemCode.CouponEmail]: ({ address, code }) =>
        address === CouponAddress.Missing
            ? `Voor de kortingscode ${code} is een e-mailadres nodig.`
            : `De kortingscode ${code} hoort bij een ander e-mailadres.`,
    [ProblemCode.CouponAlreadyAdded]: ({ code }) =>
        `De kortingscode ${code} bestaat al of is al toegevoegd.`,
    [ProblemCode.PointsTooFew]: ({ balance }) =>
        `Deze klant heeft te weinig punten. Het saldo is ${balance}.`,
    [ProblemCode.PointsMinimum]: ({ minimum }) =>
        `Er zijn minstens ${minimum} punten nodig.`,
    [ProblemCode.PointsMaximum]: ({ maximum }) =>
        `Er kunnen hoogstens ${maximum} punten worden gebruikt.`,
    [ProblemCode.PaymentNotPossible]: () =>
        'Deze manier van betalen kan nu niet.',
    [ProblemCode.PaymentUnanswered]: () =>
        'Mollie gaf geen antwoord. Controleer de betaling voordat je het opnieuw probeert.',
    [ProblemCode.RefundTooMuch]: ({ maximumCents }) =>
        `Je kunt hoogstens ${amountText(maximumCents)} terugbetalen.`,
    [ProblemCode.RefundWaiting]: () =>
        'Er loopt al een terugbetaling. Wacht tot die klaar is.',
    [ProblemCode.RefundRefused]: () =>
        'Mollie heeft de terugbetaling geweigerd. Controleer de betaling bij Mollie.',
    [ProblemCode.NotAllowed]: () => Notice.NotAllowed,
    [ProblemCode.NeedsConfirmation]: ({ expiresAt }) =>
        `Bevestig deze actie eerst. Dat kan tot ${timeOf(parseISO(expiresAt))}.`,
    [ProblemCode.ConfirmationUsed]: () =>
        'Deze bevestiging is al gebruikt. Er is niets nog een keer uitgevoerd.',
    [ProblemCode.ConfirmationExpired]: () =>
        'Deze bevestiging is verlopen. Er is niets veranderd. Open de actie opnieuw als je verder wilt.',
    [ProblemCode.AlreadyDone]: (now) => `Dit was al gedaan.${whoAndWhen(now)}`,
    [ProblemCode.NotPossibleNow]: (now) =>
        `Dit kan nu niet.${whoAndWhen(now)}`,
    [ProblemCode.ChangedMeanwhile]: ({ start, ...now }) =>
        start === null
            ? `Dit is intussen veranderd.${whoAndWhen(now)} Open het opnieuw.`
            : `De afhaaltijd is al veranderd naar ${timeOf(parseISO(start))}. Open het opnieuw.`,
    [ProblemCode.StillUsed]: ({ by }) =>
        `Dit wordt nog gebruikt door ${namesOf(by)}.`,
    [ProblemCode.ConditionCircle]: ({ groups }) =>
        `Deze keuzegroepen wachten op elkaar: ${namesOf(groups)}.`,
    [ProblemCode.LinkUsed]: () => 'Deze link is al gebruikt.',
    [ProblemCode.LinkExpired]: () => 'Deze link is verlopen.',
    [ProblemCode.LinkUnknown]: () => 'Deze link werkt niet.',
    [ProblemCode.SignInFailed]: () => 'Inloggen is niet gelukt.',
    [ProblemCode.WrongPassword]: () => 'Het wachtwoord klopt niet.',
    [ProblemCode.PasswordTooShort]: ({ minimum }) =>
        `Het wachtwoord heeft minstens ${minimum} tekens nodig.`,
    [ProblemCode.AddressInUse]: () => 'Dit e-mailadres is al in gebruik.',
    [ProblemCode.GoogleInUse]: () =>
        'Dit Google-account hoort al bij een ander account.',
    [ProblemCode.GoogleUnconfirmed]: () =>
        'Google heeft dit e-mailadres niet bevestigd.',
    [ProblemCode.SecondStepNeeded]: () =>
        'Log eerst in het dashboard in met de tweede stap.',
    [ProblemCode.MailLimit]: ({ period }) =>
        period === MailLimitPeriod.Day
            ? 'Er zijn vandaag te veel e-mails verstuurd. Probeer het morgen opnieuw.'
            : 'Er zijn dit uur te veel e-mails verstuurd. Probeer het straks opnieuw.',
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
    const write = TEXTS[code] as (known: ShopProblem['values']) => string;
    return write(values);
}
