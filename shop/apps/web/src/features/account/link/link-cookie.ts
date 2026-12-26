import 'server-only';

import { CodeInput } from '@minomarkt/shared/shapes/answers';
import { cookies } from 'next/headers';

const SECONDS_KEPT = 60 * 60;

const LINK_COOKIE = {
    httpOnly: true,
    name: '__Host-mino_account_link',
    path: '/',
    sameSite: 'lax',
    secure: true,
} as const;

export async function readLinkCode(): Promise<string | null> {
    const store = await cookies();
    const link = CodeInput.safeParse({
        code: store.get(LINK_COOKIE.name)?.value,
    });
    return link.data?.code ?? null;
}

export async function writeLinkCode(code: string): Promise<void> {
    const store = await cookies();
    store.set({ ...LINK_COOKIE, maxAge: SECONDS_KEPT, value: code });
}

export async function clearLinkCode(): Promise<void> {
    const store = await cookies();
    store.set({ ...LINK_COOKIE, maxAge: 0, value: '' });
}
