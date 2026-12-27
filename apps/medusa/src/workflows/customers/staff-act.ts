import { z } from 'zod';

import { readBody } from '../settings/input.ts';

export const Confirmed = z.strictObject({
    confirmation: z.string().min(1).max(200),
});

export type Confirmed = z.infer<typeof Confirmed>;

export const PageQuestion = z.object({
    page: z.coerce.number().int().positive().default(1),
});

export const NothingElse = z.strictObject({});

export function readAct<Schema extends z.ZodType>(
    schema: Schema,
    body: unknown,
): Confirmed | z.output<Schema> {
    return Confirmed.safeParse(body).data ?? readBody(schema, body);
}

export function isConfirmed(body: Confirmed | object): body is Confirmed {
    return 'confirmation' in body;
}
