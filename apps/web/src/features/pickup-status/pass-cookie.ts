import 'server-only';

import type { Moment } from '@minomarkt/shared/shapes/basics';
import { cookies } from 'next/headers';

import { privateCookie } from '~/lib/private-cookie';

const PASS_COOKIE = privateCookie('__Host-mino_order_pass');

export async function readPassCode(): Promise<string | null> {
    const store = await cookies();
    return store.get(PASS_COOKIE.name)?.value || null;
}

export async function keepPassCode(code: string, until: Moment): Promise<void> {
    const store = await cookies();
    store.set({ ...PASS_COOKIE, expires: new Date(until), value: code });
}

export async function forgetPassCode(): Promise<void> {
    const store = await cookies();
    if (store.has(PASS_COOKIE.name)) {
        store.set({ ...PASS_COOKIE, maxAge: 0, value: '' });
    }
}
