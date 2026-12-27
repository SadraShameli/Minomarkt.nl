import 'server-only';

import { cookies } from 'next/headers';

import { SIGNED_IN_MARKER } from '~/lib/signed-in-marker';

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

const MARKER_COOKIE = {
    ...CUSTOMER_COOKIE,
    httpOnly: false,
    name: SIGNED_IN_MARKER,
} as const;

export async function readSession(): Promise<string | null> {
    const store = await cookies();
    return (store.get(CUSTOMER_COOKIE.name)?.value ?? '') || null;
}

export function sessionInHeader(header: string): string | null {
    const start = `${CUSTOMER_COOKIE.name}=`;
    const cookie = header
        .split(';')
        .map((part) => part.trim())
        .find((part) => part.startsWith(start));
    return (cookie?.slice(start.length) ?? '') || null;
}

export async function writeSession({
    keepUntil,
    token,
}: CustomerSession): Promise<void> {
    const store = await cookies();
    const end = keepUntil === null ? {} : { expires: keepUntil };
    store.set({ ...CUSTOMER_COOKIE, ...end, value: token });
    store.set({ ...MARKER_COOKIE, ...end, value: '1' });
}

export async function clearSession(): Promise<void> {
    const store = await cookies();
    store.set({ ...CUSTOMER_COOKIE, maxAge: 0, value: '' });
    store.set({ ...MARKER_COOKIE, maxAge: 0, value: '' });
}
