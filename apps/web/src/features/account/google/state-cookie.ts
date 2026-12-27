import 'server-only';

import { GoogleStartInput } from '@minomarkt/shared/shapes/sign-in';
import { StoredLocale } from '@minomarkt/shared/values/locale';
import { cookies } from 'next/headers';
import * as z from 'zod';

import { privateCookie } from '~/lib/private-cookie';

const SECONDS_KEPT = 20 * 60;

const STATE_COOKIE = privateCookie('__Host-mino_google_state');

const KeptStart = GoogleStartInput.extend({
    language: StoredLocale,
    state: z.string().min(1).max(500),
});
export type KeptStart = z.infer<typeof KeptStart>;

function readJson(text: string | undefined): unknown {
    try {
        return JSON.parse(text ?? 'null');
    } catch {
        return null;
    }
}

export async function keepGoogleStart(start: KeptStart): Promise<void> {
    const store = await cookies();
    store.set({
        ...STATE_COOKIE,
        maxAge: SECONDS_KEPT,
        value: JSON.stringify(start),
    });
}

export async function takeGoogleStart(): Promise<KeptStart | null> {
    const store = await cookies();
    const kept = KeptStart.safeParse(
        readJson(store.get(STATE_COOKIE.name)?.value),
    );
    store.set({ ...STATE_COOKIE, maxAge: 0, value: '' });
    return kept.data ?? null;
}
