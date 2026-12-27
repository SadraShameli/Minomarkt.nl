import 'server-only';

import { CodeInput } from '@minomarkt/shared/shapes/answers';
import { cookies } from 'next/headers';

import { privateCookie } from '~/lib/private-cookie';

const SECONDS_KEPT = 60 * 60;

const LINK_COOKIE = privateCookie('__Host-mino_account_link');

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
