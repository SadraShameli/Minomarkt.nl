import { z } from 'zod';

import { Confirmed } from '~/modules/staff/access/ask-or-run';
import { readBody } from '~/workflows/settings/input';

export const PageQuestion = z.object({
    page: z.coerce.number().int().positive().default(1),
});

export function readAct<Schema extends z.ZodType>(
    schema: Schema,
    body: unknown,
): Confirmed | z.output<Schema> {
    return Confirmed.safeParse(body).data ?? readBody(schema, body);
}
