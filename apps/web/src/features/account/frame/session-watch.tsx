'use client';

import { nameVisitor } from '@minomarkt/observability/browser-reports';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react';

import { TYPED_FIELD } from '~/components/frame/keep-presses';
import {
    askToReload,
    MessageSource,
    MessageType,
    replaceMessages,
    type ScreenMessage,
} from '~/components/messages';
import { keepTyped } from '~/features/account/form-draft';
import { visitorQuery } from '~/features/menu/visitor-query';
import { replaceAddress } from '~/lib/i18n/open-address';
import { useIsNewVisit } from '~/lib/query/handed-over';
import { signedInMark } from '~/lib/signed-in-marker';

const FORM_FIELD = 'form :is(input:not([type="search"]), select, textarea)';
const KEPT_FIELD = `${TYPED_FIELD}, form iframe`;

interface SessionWatchProps {
    readonly customerId: Id;
    readonly mark: string | null;
    readonly otherText?: string;
    readonly signIn?: ScreenMessage['link'] | undefined;
    readonly text: string;
    readonly visit: string;
}

function hidePage(isHidden: boolean): void {
    document.documentElement.hidden = isHidden;
}

export function SessionWatch({
    customerId,
    mark,
    otherText,
    signIn,
    text,
    visit,
}: SessionWatchProps) {
    const client = useQueryClient();
    const isNewVisit = useIsNewVisit(visit);
    const { data, dataUpdatedAt, isFetchedAfterMount, refetch } = useQuery({
        ...visitorQuery,
        refetchOnMount: ({ state }) =>
            isNewVisit() &&
            state.data?.customerId === customerId &&
            signedInMark() === mark
                ? false
                : 'always',
    });
    const knownMark = useRef(mark);
    const isClosing = useRef(false);
    const changedFields = useRef(new Set<Element>());
    const visitorId = isFetchedAfterMount ? data?.customerId : undefined;

    function filledIn(): Element[] {
        return [
            ...changedFields.current,
            ...document.querySelectorAll(KEPT_FIELD),
        ].filter(({ isConnected }) => isConnected);
    }

    function isOfOther(): boolean {
        return signedInMark() !== knownMark.current;
    }

    function hideFromOther(): void {
        if (!isClosing.current) {
            hidePage(isOfOther() && filledIn().length === 0);
        }
    }

    function close(reason = text): void {
        if (filledIn().length === 0) {
            isClosing.current = true;
            hidePage(true);
            if (signIn) {
                replaceAddress(signIn.address);
            } else {
                window.location.reload();
            }
        } else if (signIn) {
            replaceMessages(MessageSource.Session, [
                { kind: MessageType.Error, link: signIn, text: reason },
            ]);
        } else {
            askToReload(reason, () => keepTyped(filledIn()));
        }
    }

    async function look(): Promise<void> {
        hideFromOther();
        if (isOfOther()) {
            await client.cancelQueries({ queryKey: visitorQuery.queryKey });
        }
        const { isError } = await refetch({ cancelRefetch: false });
        if (isError && isOfOther()) {
            close();
        }
    }

    const hideNow = useEffectEvent(hideFromOther);
    const lookNow = useEffectEvent(look);
    const follow = useEffectEvent((id: Id | null): void => {
        if (id !== customerId) {
            close(id === null ? text : otherText);
            return;
        }
        knownMark.current = signedInMark();
        hidePage(false);
    });

    useLayoutEffect(() => {
        hideNow();
        return () => {
            hidePage(false);
        };
    }, []);

    useEffect(() => {
        if (visitorId !== undefined) {
            follow(visitorId);
        }
    }, [dataUpdatedAt, visitorId]);

    useEffect(() => {
        nameVisitor(customerId);
        return () => {
            nameVisitor(null);
        };
    }, [customerId]);

    useEffect(() => {
        const ended = new AbortController();
        const { signal } = ended;
        const noteChange = ({ target }: Event): void => {
            if (target instanceof Element && target.matches(FORM_FIELD)) {
                changedFields.current.add(target);
            }
        };
        const hideWhenKept = ({ persisted }: PageTransitionEvent): void => {
            if (persisted) {
                hidePage(true);
            }
        };
        const see = (): void => {
            if (document.visibilityState === 'visible') {
                void lookNow();
            }
        };
        document.addEventListener('visibilitychange', see, { signal });
        window.addEventListener(
            'pageshow',
            ({ persisted }) => {
                if (persisted || isOfOther()) {
                    see();
                }
            },
            { signal },
        );
        for (const name of ['focus', 'popstate']) {
            window.addEventListener(name, see, { signal });
        }
        window.addEventListener('pagehide', hideWhenKept, { signal });
        document.addEventListener('input', noteChange, { signal });
        return () => {
            ended.abort();
        };
    }, []);

    return null;
}
