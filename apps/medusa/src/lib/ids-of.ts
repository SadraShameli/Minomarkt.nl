import { z } from 'zod';

const Rows = z.array(z.object({ id: z.string() }));

export function idsOf(rows: unknown): string[] {
    return Rows.parse(rows).map(({ id }) => id);
}
