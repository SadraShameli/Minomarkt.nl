import { addDays, dayOf } from '@minomarkt/shared/dates';
import { cleanPhone } from '@minomarkt/shared/phone';
import {
    DetailFault,
    ProblemCode,
    type ProblemValues,
} from '@minomarkt/shared/problems';
import { Day } from '@minomarkt/shared/shapes/basics';
import {
    type RequestField,
    RequestForms,
    RequestInput,
} from '@minomarkt/shared/shapes/requests';
import {
    type FormKind,
    RequestFieldKind,
} from '@minomarkt/shared/values/requests';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';

type Fault = ProblemValues<
    typeof ProblemCode.DetailsMissing
>['fields'][number];

const Typed = z.object({ answers: z.record(z.string(), z.unknown()) });

function textOf(value: unknown): string {
    return typeof value === 'string' || typeof value === 'number'
        ? String(value).trim()
        : '';
}

function isFromTomorrow(typed: string): boolean {
    const day = Day.safeParse(typed.split('/').toReversed().join('-'));
    return day.success && day.data >= addDays(dayOf(new Date()), 1);
}

function isPossible(kind: RequestFieldKind, typed: string): boolean {
    switch (kind) {
        case RequestFieldKind.Date:
            return isFromTomorrow(typed);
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
): Fault | null {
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

export function checkRequest<Form extends FormKind>(
    body: unknown,
    forms: readonly Form[],
): Extract<RequestInput, { form: Form }> {
    const form = forms.find(
        (kind) => z.object({ form: z.literal(kind) }).safeParse(body).success,
    );
    if (form === undefined) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const input = RequestInput.safeParse(body);
    const refused = new Set(
        input.error?.issues.map(({ path }) => path.slice(0, 2).join('.')),
    );
    const answers = Typed.safeParse(body).data?.answers ?? {};
    const faults: Fault[] = RequestForms[form].fields.flatMap((field) => {
        const fault = faultOf(
            field,
            textOf(answers[field.name]),
            refused.has(`answers.${field.name}`),
        );
        return fault === null ? [] : [fault];
    });
    if (input.success && faults.length === 0) {
        return input.data as Extract<RequestInput, { form: Form }>;
    }
    return throwProblem(ProblemCode.DetailsMissing, {
        fields:
            faults.length > 0
                ? faults
                : [...refused].map((field) => ({
                      fault: DetailFault.Invalid,
                      field,
                  })),
    });
}
