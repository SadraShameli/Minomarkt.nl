import 'server-only';

import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';

import type { Messages } from '~/lib/i18n/messages';

import { MoreMessages } from './more-messages';

function pick<Words extends object>(
    words: Words,
    names: readonly (keyof Words)[],
): Partial<Words> {
    const picked: Partial<Words> = {};
    for (const name of names) {
        picked[name] = words[name];
    }
    return picked;
}

interface ChosenWordsProps {
    readonly account?: readonly (keyof Messages['account'])[];
    readonly children: ReactNode;
    readonly order?: readonly (keyof Messages['order'])[];
    readonly signIn?: readonly (keyof Messages['signIn'])[];
}

export async function ChosenWords({
    account = [],
    children,
    order = [],
    signIn = [],
}: ChosenWordsProps) {
    const messages = await getMessages();

    return (
        <MoreMessages
            messages={{
                account: pick(messages.account, account),
                order: pick(messages.order, order),
                signIn: pick(messages.signIn, signIn),
            }}
        >
            {children}
        </MoreMessages>
    );
}
