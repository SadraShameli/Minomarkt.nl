'use client';

import { nameVisitor } from '@minomarkt/observability/browser-reports';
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
import { keepTyped } from '~/features/account/form-draft';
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
    const changedFields = useRef(new Set<Element>());

    function filledIn(): Element[] {
        return [
            ...changedFields.current,
            ...document.querySelectorAll(KEPT_FIELD),
        ].filter(({ isConnected }) => isConnected);
    }

    async function look(): Promise<void> {
        const hasEnded = await answerInTime(
            () => hasSessionEnded(customerId),
            LONGEST_LOOK_MS,
        );
        if (hasEnded !== true || isLeft.current) {
            return;
        }
        nameVisitor(null);
        if (filledIn().length === 0) {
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
            askToReload(text, () => keepTyped(filledIn()));
        }
    }

    const lookNow = useEffectEvent(look);
    useSeenAgain(look);

    useEffect(() => {
        nameVisitor(customerId);
        return () => {
            nameVisitor(null);
        };
    }, [customerId]);

    useEffect(() => {
        const ended = new AbortController();
        const { signal } = ended;
        const see = (): void => {
            void lookNow();
        };
        const noteChange = ({ target }: Event): void => {
            if (target instanceof Element && target.matches(FORM_FIELD)) {
                changedFields.current.add(target);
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
