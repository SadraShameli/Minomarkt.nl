import 'server-only';

import { cookies } from 'next/headers';

import {
    MESSAGES_COOKIE,
    type PassedMessage,
    writePassed,
} from './passed-message';

export const PassedFor = { NextPage: 5, NextVisit: 10 * 60 } as const;

export type PassedFor = (typeof PassedFor)[keyof typeof PassedFor];

export async function passMessages(
    messages: readonly PassedMessage[],
    maxAge: PassedFor,
): Promise<void> {
    if (messages.length > 0) {
        (await cookies()).set({
            httpOnly: false,
            maxAge,
            name: MESSAGES_COOKIE,
            path: '/',
            sameSite: 'lax',
            secure: true,
            value: writePassed(messages),
        });
    }
}
