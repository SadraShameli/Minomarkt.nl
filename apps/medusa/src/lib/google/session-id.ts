import * as z from 'zod';

import { throwUnauthorized } from '~/lib/session';

const WithId = z.object({ id: z.string().min(1) });

export function requireSessionId(session: unknown): string {
    const known = WithId.safeParse(session);
    return known.success ? known.data.id : throwUnauthorized();
}
