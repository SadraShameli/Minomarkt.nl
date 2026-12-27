'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent } from 'react';

import { showMessage } from '~/components/messages';

import { GOOGLE_PARAMETER, readGoogleReturn } from './google-return';

export function GoogleAnswer({ connected }: { readonly connected: string }) {
    const t = useTranslations('problems.account');
    const showAnswer = useEffectEvent((answer: string) => {
        showMessage(readGoogleReturn(t, answer, connected));
    });

    useEffect(() => {
        const address = new URL(window.location.href);
        const answer = address.searchParams.get(GOOGLE_PARAMETER);
        if (answer === null) {
            return;
        }
        address.searchParams.delete(GOOGLE_PARAMETER);
        window.history.replaceState(window.history.state, '', address);
        showAnswer(answer);
    }, []);

    return null;
}
