import type * as z from 'zod';

import { addDays, dayOf } from './dates.ts';
import { cleanPhone } from './phone.ts';
import {
    DetailFault,
    type ProblemCode,
    type ProblemValues,
} from './problems.ts';
import { Day } from './shapes/basics.ts';
import {
    CateringAnswers,
    ContactAnswers,
    NewsletterAnswers,
    type RequestField,
    RequestForms,
} from './shapes/requests.ts';
import { FormKind, RequestFieldKind } from './values/requests.ts';

export type RequestFault = ProblemValues<
    typeof ProblemCode.DetailsMissing
>['fields'][number];

const DATE_AS_TYPED = /^\d{2}\/\d{2}\/\d{4}$/;

export type TypedAnswers = Readonly<Record<string, unknown>>;

const ANSWERS: Readonly<Record<FormKind, z.ZodType>> = {
    [FormKind.Catering]: CateringAnswers,
    [FormKind.Contact]: ContactAnswers,
    [FormKind.Newsletter]: NewsletterAnswers,
};

export function dayOfTyped(typed: string): Day | null {
    const date = typed.trim();
    return DATE_AS_TYPED.test(date)
        ? (Day.safeParse(date.split('/').toReversed().join('-')).data ?? null)
        : null;
}

export function firstRequestDay(): Day {
    return addDays(dayOf(new Date()), 1);
}

function textOf(value: unknown): string {
    return typeof value === 'string' || typeof value === 'number'
        ? String(value).trim()
        : '';
}

function isPossible(kind: RequestFieldKind, typed: string): boolean {
    switch (kind) {
        case RequestFieldKind.Date: {
            const day = dayOfTyped(typed);
            return day !== null && day >= firstRequestDay();
        }
        case RequestFieldKind.Phone:
            return cleanPhone(typed) !== null;
        default:
            return true;
    }
}

function faultOf(
    { kind, longest, name: field, required }: RequestField,
    typed: string,
    isRefused: boolean,
): RequestFault | null {
    if (typed === '') {
        return required ? { fault: DetailFault.Required, field } : null;
    }
    if (longest !== null && typed.length > longest) {
        return { fault: DetailFault.TooLong, field, maximum: longest };
    }
    return isRefused || !isPossible(kind, typed)
        ? { fault: DetailFault.Invalid, field }
        : null;
}

export function requestFaults(
    form: FormKind,
    answers: TypedAnswers,
): RequestFault[] {
    const refused = new Set(
        ANSWERS[form].safeParse(answers).error?.issues.map(
            ({ path }) => path[0],
        ),
    );
    return RequestForms[form].fields.flatMap((field) => {
        const fault = faultOf(
            field,
            textOf(answers[field.name]),
            refused.has(field.name),
        );
        return fault === null ? [] : [fault];
    });
}
