import 'server-only';

import { BrowserEventName } from '@minomarkt/shared/shapes/measuring';
import type { Session, SignedIn } from '@minomarkt/shared/shapes/sign-in';
import { cookies, headers } from 'next/headers';

import { STAFF_SESSION } from '~/content/sign-in/cookies';
import { joinCart } from '~/features/cart/server/join-cart';
import { flashCookie } from '~/features/measuring';
import { messageCookie } from '~/features/order-again/message-cookie';
import { writeSession } from '~/server/session';

export function keepSession({ keepUntil, token }: Session): Promise<void> {
    return writeSession({
        keepUntil: keepUntil === null ? null : new Date(keepUntil),
        token,
    });
}

export async function enterSession(session: Session): Promise<void> {
    await keepSession(session);
    const messages = messageCookie(await joinCart());
    if (messages !== null) {
        const store = await cookies();
        store.set(messages.name, messages.value, messages.options);
    }
}

export async function startSession(signedIn: SignedIn): Promise<void> {
    await enterSession(signedIn);
    const [incoming, store] = await Promise.all([headers(), cookies()]);
    const flash = flashCookie({
        cookies: incoming.get('cookie') ?? '',
        events: [
            signedIn.newAccount
                ? BrowserEventName.SignUp
                : BrowserEventName.Login,
        ],
        isStaff: store.has(STAFF_SESSION.name),
        orderedAgain: [],
    });
    if (flash !== null) {
        store.set(flash.name, flash.value, flash.options);
    }
}
