import 'server-only';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import {
    PASSED_COOKIE,
    type PassedMessage,
    writePassed,
} from './passed-message';

const SECONDS_KEPT = 15;

export async function goWithMessages(
    address: string,
    messages: readonly PassedMessage[],
): Promise<never> {
    const store = await cookies();
    if (messages.length > 0) {
        store.set({
            httpOnly: false,
            maxAge: SECONDS_KEPT,
            name: PASSED_COOKIE,
            path: '/',
            sameSite: 'lax',
            secure: true,
            value: writePassed(messages),
        });
    }
    return redirect(address);
}
