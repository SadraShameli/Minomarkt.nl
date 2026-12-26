import 'server-only';

import type { Moment } from '@minomarkt/shared/shapes/basics';
import { cookies } from 'next/headers';

const PASS_COOKIE = {
    httpOnly: true,
    name: '__Host-mino_order_pass',
    path: '/',
    sameSite: 'lax',
    secure: true,
} as const;

export async function readPassCode(): Promise<string | null> {
    const store = await cookies();
    return store.get(PASS_COOKIE.name)?.value || null;
}

export async function keepPassCode(
    code: string,
    until: Moment,
): Promise<void> {
    const store = await cookies();
    store.set({ ...PASS_COOKIE, expires: new Date(until), value: code });
}

export async function forgetPassCode(): Promise<void> {
    const store = await cookies();
    if (store.has(PASS_COOKIE.name)) {
        store.set({ ...PASS_COOKIE, maxAge: 0, value: '' });
    }
}
