import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import type { z } from 'zod';

import { throwProblem } from '~/lib/problem';

function faultOf(issue: z.core.$ZodIssue) {
    const field = issue.path.join('.');
    if (issue.code === 'too_big' && issue.origin === 'string') {
        const maximum = Number(issue.maximum);
        return { fault: DetailFault.TooLong, field, maximum };
    }
    return {
        fault:
            issue.code === 'invalid_format'
                ? DetailFault.Invalid
                : DetailFault.Required,
        field,
    };
}

export function readInput<Input>(
    schema: z.core.$ZodType<Input>,
    body: unknown,
): Input {
    const input = z.safeParse(schema, body);
    return input.success
        ? input.data
        : throwProblem(ProblemCode.DetailsMissing, {
              fields: input.error.issues.map(faultOf),
          });
}
