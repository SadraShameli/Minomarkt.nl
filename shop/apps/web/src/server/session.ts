import 'server-only';

import { cookies } from 'next/headers';

interface CustomerSession {
    readonly keepUntil: Date | null;
    readonly token: string;
}

const CUSTOMER_COOKIE = {
    httpOnly: true,
    name: '__Host-mino_customer',
    path: '/',
    sameSite: 'lax',
    secure: true,
} as const;

export async function readSession(): Promise<string | null> {
    const store = await cookies();
    return store.get(CUSTOMER_COOKIE.name)?.value || null;
}

export async function writeSession({
    keepUntil,
    token,
}: CustomerSession): Promise<void> {
    const store = await cookies();
    store.set({
        ...CUSTOMER_COOKIE,
        ...(keepUntil === null ? {} : { expires: keepUntil }),
        value: token,
    });
}

export async function clearSession(): Promise<void> {
    const store = await cookies();
    store.set({ ...CUSTOMER_COOKIE, maxAge: 0, value: '' });
}
