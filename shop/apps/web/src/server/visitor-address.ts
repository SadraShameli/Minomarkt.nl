import 'server-only';

import { headers } from 'next/headers';

export async function readVisitorAddress(): Promise<string | null> {
    const forwarded = (await headers()).get('x-forwarded-for');
    return forwarded?.split(',').at(-1)?.trim() || null;
}
