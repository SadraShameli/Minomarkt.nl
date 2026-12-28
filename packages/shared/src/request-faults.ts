import type * as z from 'zod';

import type { RequestField } from './newsletter-field.ts';
import { DetailFault, type ProblemCode } from './problems.ts';
import { dayOfTyped, firstRequestDay } from './request-days.ts';
import { RequestForms } from './request-forms.ts';
import type { ProblemValues } from './shapes/problem.ts';
import {
    CateringAnswers,
    ContactAnswers,
    NewsletterAnswers,
} from './shapes/requests.ts';
import { FormKind, RequestFieldKind } from './values/requests.ts';

export type RequestFault = ProblemValues<
    typeof ProblemCode.DetailsMissing
>['fields'][number];

export type TypedAnswers = Readonly<Record<string, unknown>>;

type CleanPhone = (typed: string) => string | null;

const ANSWERS: Readonly<Record<FormKind, z.ZodType>> = {
    [FormKind.Catering]: CateringAnswers,
    [FormKind.Contact]: ContactAnswers,
    [FormKind.Newsletter]: NewsletterAnswers,
};

function textOf(value: unknown): string {
    return typeof value === 'string' || typeof value === 'number'
        ? String(value).trim()
        : '';
}

function isPossible(
    kind: RequestFieldKind,
    typed: string,
    cleanPhone: CleanPhone,
): boolean {
    switch (kind) {
        case RequestFieldKind.Date: {
            const day = dayOfTyped(typed);
            return day !== null && day >= firstRequestDay();
        }
        case RequestFieldKind.Phone: {
            return cleanPhone(typed) !== null;
        }
        case RequestFieldKind.Email:
        case RequestFieldKind.Number:
        case RequestFieldKind.Text:
        case RequestFieldKind.Textarea: {
            return true;
        }
    }
}

function faultOf(
    { kind, longest, name: field, required }: RequestField,
    typed: string,
    isRefused: boolean,
    cleanPhone: CleanPhone,
): RequestFault | null {
    if (typed === '') {
        return required ? { fault: DetailFault.Required, field } : null;
    }
    if (longest !== null && typed.length > longest) {
        return { fault: DetailFault.TooLong, field, maximum: longest };
    }
    return isRefused || !isPossible(kind, typed, cleanPhone)
        ? { fault: DetailFault.Invalid, field }
        : null;
}

export function requestFaults(
    form: FormKind,
    answers: TypedAnswers,
    cleanPhone: CleanPhone,
): RequestFault[] {
    const refused = new Set(
        ANSWERS[form]
            .safeParse(answers)
            .error?.issues.map(({ path }) => path[0]),
    );
    return RequestForms[form].fields.flatMap((field) => {
        const fault = faultOf(
            field,
            textOf(answers[field.name]),
            refused.has(field.name),
            cleanPhone,
        );
        return fault === null ? [] : [fault];
    });
}
