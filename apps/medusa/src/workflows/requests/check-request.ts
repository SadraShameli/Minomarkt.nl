import { cleanPhone } from '@minomarkt/shared/phone';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { requestFaults } from '@minomarkt/shared/request-faults';
import { RequestInput } from '@minomarkt/shared/shapes/requests';
import type { FormKind } from '@minomarkt/shared/values/requests';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';

const Typed = z.object({ answers: z.record(z.string(), z.unknown()) });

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
    const faults = requestFaults(
        form,
        Typed.safeParse(body).data?.answers ?? {},
        cleanPhone,
    );
    if (input.success && faults.length === 0) {
        return input.data as Extract<RequestInput, { form: Form }>;
    }
    const refused = new Set(
        input.error?.issues.map(({ path }) => path.join('.')),
    );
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
