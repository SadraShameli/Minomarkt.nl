import {
    DetailFault,
    ProblemCode,
    type ShopProblem,
} from '@minomarkt/shared/problems';
import { dayOfTyped } from '@minomarkt/shared/request-days';
import type { RequestFault } from '@minomarkt/shared/request-faults';
import {
    isProblem,
    type Received,
    type Refusal,
} from '@minomarkt/shared/shapes/answers';
import type { NewsletterAnswer } from '@minomarkt/shared/shapes/newsletter';
import {
    type RequestField,
    RequestForms,
} from '@minomarkt/shared/shapes/requests';
import {
    FormKind,
    RequestFieldKind,
    SignupState,
} from '@minomarkt/shared/values/requests';

export const FORM_FIELD = 'form';
export const TRAP_FIELD = 'mino_website';
export const NEWSLETTER_ANCHOR = 'footer-newsletter';

export type RequestEntry = Record<string, string>;

export type RequestAnswer = NewsletterAnswer | Received | Refusal;

export type FaultTexts = Readonly<Record<string, string>>;

export const Outcome = {
    Faults: 'faults',
    Refused: 'refused',
    Sent: 'sent',
    Waiting: 'waiting',
} as const;

export type RequestOutcome =
    | { readonly kind: typeof Outcome.Faults; readonly texts: FaultTexts }
    | { readonly kind: typeof Outcome.Refused; readonly text: string }
    | { readonly kind: typeof Outcome.Sent }
    | { readonly kind: typeof Outcome.Waiting };

interface ThanksText {
    readonly text: string;
    readonly title: string | null;
}

export const SEND_TEXTS: Readonly<Record<FormKind, string>> = {
    [FormKind.Catering]: 'Aanvraag versturen',
    [FormKind.Contact]: 'Versturen',
    [FormKind.Newsletter]: 'Aanmelden',
};

export const THANKS_TEXTS: Readonly<Record<FormKind, ThanksText>> = {
    [FormKind.Catering]: {
        text: 'We bellen je zo snel mogelijk.',
        title: 'Bedankt!',
    },
    [FormKind.Contact]: {
        text: 'We nemen zo snel mogelijk contact met je op.',
        title: 'Bedankt!',
    },
    [FormKind.Newsletter]: {
        text: 'Bijna klaar! Klik op de link in de e-mail die we je sturen. Sta je al op de lijst? Dan krijg je geen e-mail en hoef je niets te doen.',
        title: null,
    },
};

export const WAITING_TEXT =
    'Je aanmelding is ontvangen. De e-mail met de link om hem te bevestigen komt later. Op een drukke dag is dat morgen.';

export const NOT_SENT =
    'Versturen is niet gelukt. Probeer het opnieuw of bel ons.';
const TOO_MANY = 'Te veel aanvragen. Probeer het later opnieuw.';
const SIGNUP_FAILED = 'Aanmelden is niet gelukt. Probeer het later opnieuw.';
const SIGNUP_CANCELLED =
    'Je aanmelding is niet verwerkt. Neem contact met ons op als je je wilt aanmelden.';

const INVALID_TEXTS: Readonly<Record<RequestFieldKind, string>> = {
    [RequestFieldKind.Date]: 'Vul een datum in als dd/mm/jjjj.',
    [RequestFieldKind.Email]: 'Vul een geldig e-mailadres in.',
    [RequestFieldKind.Number]: 'Vul een getal vanaf 1 in.',
    [RequestFieldKind.Phone]: 'Vul een geldig telefoonnummer in.',
    [RequestFieldKind.Text]: NOT_SENT,
    [RequestFieldKind.Textarea]: NOT_SENT,
};
const DATE_TOO_EARLY = 'Kies een datum vanaf morgen.';

function textOfFault(
    { kind, label }: RequestField,
    fault: RequestFault,
    typed: string,
): string {
    switch (fault.fault) {
        case DetailFault.Required: {
            return `${label} is een verplicht veld.`;
        }
        case DetailFault.TooLong: {
            return kind === RequestFieldKind.Email
                ? `Dit e-mailadres is te lang. Gebruik een adres van maximaal ${fault.maximum} tekens.`
                : `Gebruik maximaal ${fault.maximum} tekens.`;
        }
        case DetailFault.Invalid: {
            return kind === RequestFieldKind.Date && dayOfTyped(typed) !== null
                ? DATE_TOO_EARLY
                : INVALID_TEXTS[kind];
        }
    }
}

export function faultTexts(
    form: FormKind,
    answers: RequestEntry,
    faults: readonly RequestFault[],
): FaultTexts {
    return Object.fromEntries(
        RequestForms[form].fields.flatMap((field) => {
            const fault = faults.find((one) => one.field === field.name);
            return fault === undefined
                ? []
                : [
                      [
                          field.name,
                          textOfFault(field, fault, answers[field.name] ?? ''),
                      ],
                  ];
        }),
    );
}

function outcomeOfProblem(
    form: FormKind,
    answers: RequestEntry,
    problem: ShopProblem,
): RequestOutcome {
    if (problem.code === ProblemCode.TooManyAttempts) {
        return { kind: Outcome.Refused, text: TOO_MANY };
    }
    const texts =
        problem.code === ProblemCode.DetailsMissing
            ? faultTexts(form, answers, problem.values.fields)
            : {};
    return Object.keys(texts).length > 0
        ? { kind: Outcome.Faults, texts }
        : { kind: Outcome.Refused, text: NOT_SENT };
}

export function outcomeOf(
    form: FormKind,
    answers: RequestEntry,
    answer: RequestAnswer,
): RequestOutcome {
    if (isProblem(answer)) {
        return outcomeOfProblem(form, answers, answer);
    }
    if ('received' in answer) {
        return { kind: Outcome.Sent };
    }
    switch (answer.state) {
        case SignupState.Accepted:
        case SignupState.Confirming: {
            return { kind: Outcome.Sent };
        }
        case SignupState.Pending:
        case SignupState.Processing: {
            return { kind: Outcome.Waiting };
        }
        case SignupState.Failed: {
            return { kind: Outcome.Refused, text: SIGNUP_FAILED };
        }
        case SignupState.Cancelled: {
            return { kind: Outcome.Refused, text: SIGNUP_CANCELLED };
        }
    }
}
