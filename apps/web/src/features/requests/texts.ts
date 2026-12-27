import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { dayOfTyped } from '@minomarkt/shared/request-days';
import type { RequestFault } from '@minomarkt/shared/request-faults';
import {
    type RequestField,
    RequestForms,
} from '@minomarkt/shared/request-forms';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { Received } from '@minomarkt/shared/shapes/basics';
import type { NewsletterAnswer } from '@minomarkt/shared/shapes/newsletter';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import {
    FormKind,
    RequestFieldKind,
    SignupState,
} from '@minomarkt/shared/values/requests';

import type { Translator } from '~/lib/i18n/translator';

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

type RequestTranslator = Translator<'requests'>;

export type FieldName =
    (typeof RequestForms)[FormKind]['fields'][number]['name'];

function invalidText(
    kind: RequestFieldKind,
    typed: string,
    t: RequestTranslator,
): string {
    switch (kind) {
        case RequestFieldKind.Date: {
            return dayOfTyped(typed) === null
                ? t('faults.date')
                : t('faults.dateTooEarly');
        }
        case RequestFieldKind.Text:
        case RequestFieldKind.Textarea: {
            return t('refused.notSent');
        }
        default: {
            return t(`faults.${kind}`);
        }
    }
}

function textOfFault(
    { kind, name }: Pick<RequestField, 'kind'> & { readonly name: FieldName },
    fault: RequestFault,
    typed: string,
    t: RequestTranslator,
): string {
    switch (fault.fault) {
        case DetailFault.Required: {
            return t('faults.required', { field: t(`fields.${name}`) });
        }
        case DetailFault.TooLong: {
            const values = { maximum: String(fault.maximum) };
            return kind === RequestFieldKind.Email
                ? t('faults.emailTooLong', values)
                : t('faults.tooLong', values);
        }
        case DetailFault.Invalid: {
            return invalidText(kind, typed, t);
        }
    }
}

export function faultTexts(
    form: FormKind,
    answers: RequestEntry,
    faults: readonly RequestFault[],
    t: RequestTranslator,
): FaultTexts {
    return Object.fromEntries(
        RequestForms[form].fields.flatMap((field) => {
            const fault = faults.find((one) => one.field === field.name);
            return fault === undefined
                ? []
                : [
                      [
                          field.name,
                          textOfFault(
                              field,
                              fault,
                              answers[field.name] ?? '',
                              t,
                          ),
                      ],
                  ];
        }),
    );
}

function outcomeOfProblem(
    form: FormKind,
    answers: RequestEntry,
    problem: ShopProblem,
    t: RequestTranslator,
): RequestOutcome {
    if (problem.code === ProblemCode.TooManyAttempts) {
        return { kind: Outcome.Refused, text: t('refused.tooMany') };
    }
    const texts =
        problem.code === ProblemCode.DetailsMissing
            ? faultTexts(form, answers, problem.values.fields, t)
            : {};
    return Object.keys(texts).length > 0
        ? { kind: Outcome.Faults, texts }
        : { kind: Outcome.Refused, text: t('refused.notSent') };
}

export function outcomeOf(
    form: FormKind,
    answers: RequestEntry,
    answer: RequestAnswer,
    t: RequestTranslator,
): RequestOutcome {
    if (isProblem(answer)) {
        return outcomeOfProblem(form, answers, answer, t);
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
            return { kind: Outcome.Refused, text: t('refused.signupFailed') };
        }
        case SignupState.Cancelled: {
            return {
                kind: Outcome.Refused,
                text: t('refused.signupCancelled'),
            };
        }
    }
}
