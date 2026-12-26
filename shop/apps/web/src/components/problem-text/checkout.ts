import { tz } from '@date-fns/tz';
import { SHOP_TIME_ZONE } from '@minomarkt/shared/dates';
import {
    DetailFault,
    ProblemCode,
    type ProblemValues,
    type ShopProblem,
} from '@minomarkt/shared/problems';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';

export const ProblemPlace = {
    Field: 'field',
    Message: 'message',
    Page: 'page',
    Window: 'window',
} as const;

export type ProblemPlace = (typeof ProblemPlace)[keyof typeof ProblemPlace];

export const CheckoutField = {
    Email: 'email',
    FirstName: 'firstName',
    LastName: 'lastName',
    Note: 'note',
    Phone: 'phone',
    Pickup: 'pickup',
    PickupConfirmed: 'pickupConfirmed',
    Time: 'time',
} as const;

export type CheckoutField = (typeof CheckoutField)[keyof typeof CheckoutField];

export type CheckoutProblemText =
    | {
          readonly field: CheckoutField;
          readonly place: typeof ProblemPlace.Field;
          readonly text: string;
      }
    | {
          readonly place: Exclude<ProblemPlace, typeof ProblemPlace.Field>;
          readonly text: string;
      };

type MissingDetail =
    ProblemValues<typeof ProblemCode.DetailsMissing>['fields'][number];

const INVALID_PHONE =
    'Vul een geldig telefoonnummer in, zodat we je over je afhaalbestelling kunnen bereiken.';
const INVALID_EMAIL = 'Vul een geldig e-mailadres in.';
const CHECK_DETAILS = 'Controleer je gegevens en probeer het opnieuw.';
const TIME_NOT_AVAILABLE =
    'Dit afhaalmoment is niet beschikbaar. Kies een ander tijdstip.';

const TYPED_FIELDS = [
    { field: CheckoutField.FirstName, label: 'Voornaam' },
    { field: CheckoutField.LastName, label: 'Achternaam' },
    { field: CheckoutField.Phone, label: 'Telefoon' },
    { field: CheckoutField.Email, label: 'E-mailadres' },
    { field: CheckoutField.Note, label: 'Opmerkingen' },
] as const;

function atField(field: CheckoutField, text: string): CheckoutProblemText {
    return { field, place: ProblemPlace.Field, text };
}

function asMessage(text: string): CheckoutProblemText {
    return { place: ProblemPlace.Message, text };
}

function onPage(text: string): CheckoutProblemText {
    return { place: ProblemPlace.Page, text };
}

function momentText(moment: Moment): string {
    return format(moment, "EEEE d MMMM 'om' HH:mm", {
        in: tz(SHOP_TIME_ZONE),
        locale: nl,
    });
}

function orderingOffText(reopensAt: Moment | null): string {
    const off = 'Online bestellen staat op dit moment uit.';
    return reopensAt === null
        ? off
        : `${off} Je kunt weer bestellen vanaf ${momentText(reopensAt)}.`;
}

function invalidText(field: CheckoutField): string {
    if (field === CheckoutField.Phone) {
        return INVALID_PHONE;
    }
    return field === CheckoutField.Email ? INVALID_EMAIL : CHECK_DETAILS;
}

function detailText(detail: MissingDetail): CheckoutProblemText {
    const typed = TYPED_FIELDS.find(({ field }) => field === detail.field);
    if (typed === undefined) {
        return asMessage(CHECK_DETAILS);
    }
    const { field, label } = typed;
    switch (detail.fault) {
        case DetailFault.Required:
            return atField(field, `${label} is een verplicht veld.`);
        case DetailFault.TooLong:
            return atField(
                field,
                `Gebruik maximaal ${detail.maximum} tekens.`,
            );
        case DetailFault.Invalid:
            return atField(field, invalidText(field));
    }
}

export function checkoutProblemTexts(
    problem: ShopProblem,
): readonly CheckoutProblemText[] | null {
    switch (problem.code) {
        case ProblemCode.OrderingOff:
            return [asMessage(orderingOffText(problem.values.reopensAt))];
        case ProblemCode.TotalChanged:
            return [
                {
                    place: ProblemPlace.Window,
                    text: 'Je bestelling is gewijzigd',
                },
            ];
        case ProblemCode.CartEmpty:
            return [onPage('Je winkelmandje is leeg')];
        case ProblemCode.CartAlreadyOrdered:
            return [onPage('Je hebt deze bestelling al geplaatst.')];
        case ProblemCode.DetailsMissing:
            return problem.values.fields.map(detailText);
        case ProblemCode.InvalidPhone:
            return [atField(CheckoutField.Phone, INVALID_PHONE)];
        case ProblemCode.InvalidEmail:
            return [atField(CheckoutField.Email, INVALID_EMAIL)];
        case ProblemCode.PickupNotConfirmed:
            return [
                atField(
                    CheckoutField.PickupConfirmed,
                    'Bevestig dat je begrijpt dat dit een afhaalbestelling is voordat je doorgaat.',
                ),
            ];
        case ProblemCode.TimeMissing:
            return [
                atField(
                    CheckoutField.Time,
                    'Kies een afhaalmoment om af te ronden.',
                ),
            ];
        case ProblemCode.TimeFull:
            return [
                atField(
                    CheckoutField.Time,
                    'Dit afhaalmoment is helaas net volgeboekt. Kies een ander tijdstip.',
                ),
            ];
        case ProblemCode.TimeInvalid:
        case ProblemCode.TimeNotOffered:
        case ProblemCode.DayClosed:
            return [atField(CheckoutField.Time, TIME_NOT_AVAILABLE)];
        case ProblemCode.PreorderOtherDay:
            return [
                atField(
                    CheckoutField.Pickup,
                    'Je winkelmandje bevat voorbestellingen voor verschillende afhaaldagen. Plaats per afhaaldag een aparte bestelling.',
                ),
            ];
        case ProblemCode.PreorderTooLate:
            return [
                asMessage(
                    `Voorbestellen van ${problem.values.dish.name} is gesloten.`,
                ),
            ];
        case ProblemCode.NoTimeLeft:
            return [
                atField(
                    CheckoutField.Pickup,
                    'Er zijn nu geen afhaaltijden. Neem contact met ons op.',
                ),
            ];
        case ProblemCode.PaymentNotPossible:
            return [
                onPage(
                    'Het is niet gelukt om de betaling te starten. Probeer het opnieuw of kies een andere betaalmethode. Neem contact met ons op als het probleem blijft.',
                ),
            ];
        case ProblemCode.PaymentUnanswered:
            return [
                onPage(
                    'We maken je betaling klaar. Dit duurt een paar seconden.',
                ),
            ];
        case ProblemCode.Busy:
            return [
                asMessage(
                    'Het is erg druk. Probeer het over een paar seconden opnieuw.',
                ),
            ];
        default:
            return null;
    }
}
