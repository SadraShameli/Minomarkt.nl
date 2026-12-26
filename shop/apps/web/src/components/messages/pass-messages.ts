import 'server-only';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import {
    MESSAGES_COOKIE,
    type PassedMessage,
    readPassed,
    writePassed,
} from './passed-message';

const SECONDS_KEPT = 15;

export async function goWithMessages(
    address: string,
    messages: readonly PassedMessage[],
): Promise<never> {
    const store = await cookies();
    const passed = [
        ...readPassed(store.get(MESSAGES_COOKIE)?.value),
        ...messages,
    ];
    if (passed.length > 0) {
        store.set({
            httpOnly: false,
            maxAge: SECONDS_KEPT,
            name: MESSAGES_COOKIE,
            path: '/',
            sameSite: 'lax',
            secure: true,
            value: writePassed(passed),
        });
    }
    return redirect(address);
}
