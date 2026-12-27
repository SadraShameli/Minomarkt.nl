'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import { useEffect, useEffectEvent, useRef } from 'react';

import { TYPED_FIELD } from '~/components/frame/keep-presses';
import {
    askToReload,
    MessageSource,
    MessageType,
    replaceMessages,
    type ScreenMessage,
} from '~/components/messages';
import { hasSessionEnded } from '~/features/account/server/actions';
import { answerInTime } from '~/lib/answer-in-time';
import { replaceAddress } from '~/lib/i18n/open-address';
import { useSeenAgain } from '~/lib/use-seen-again';

const LONGEST_LOOK_MS = 5000;
const FORM_FIELD = 'form :is(input:not([type="search"]), select, textarea)';
const KEPT_FIELD = `${TYPED_FIELD}, form iframe`;

interface SessionWatchProps {
    readonly customerId: Id;
    readonly signIn?: ScreenMessage['link'] | undefined;
    readonly text: string;
}

export function SessionWatch({ customerId, signIn, text }: SessionWatchProps) {
    const isLeft = useRef(false);
    const changedField = useRef<Element | null>(null);

    async function look(): Promise<void> {
        const hasEnded = await answerInTime(
            () => hasSessionEnded(customerId),
            LONGEST_LOOK_MS,
        );
        if (hasEnded !== true || isLeft.current) {
            return;
        }
        const isFilledIn =
            changedField.current?.isConnected === true ||
            document.querySelector(KEPT_FIELD) !== null;
        if (!isFilledIn) {
            document.documentElement.hidden = true;
            if (signIn) {
                replaceAddress(signIn.address);
            } else {
                window.location.reload();
            }
        } else if (signIn) {
            replaceMessages(MessageSource.Session, [
                { kind: MessageType.Error, link: signIn, text },
            ]);
        } else {
            askToReload(text, true);
        }
    }

    const lookNow = useEffectEvent(look);
    useSeenAgain(look);

    useEffect(() => {
        const ended = new AbortController();
        const { signal } = ended;
        const see = (): void => {
            void lookNow();
        };
        const noteChange = ({ target }: Event): void => {
            if (target instanceof Element && target.matches(FORM_FIELD)) {
                changedField.current = target;
            }
        };
        isLeft.current = false;
        see();
        window.addEventListener('popstate', see, { signal });
        document.addEventListener('input', noteChange, { signal });
        return () => {
            isLeft.current = true;
            ended.abort();
        };
    }, []);

    return null;
}
