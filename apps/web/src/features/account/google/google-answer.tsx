'use client';

import { useEffect } from 'react';

import { showMessage } from '~/components/messages';

import { GOOGLE_PARAMETER, readGoogleReturn } from './google-return';

export function GoogleAnswer() {
    useEffect(() => {
        const address = new URL(window.location.href);
        const answer = address.searchParams.get(GOOGLE_PARAMETER);
        if (answer === null) {
            return;
        }
        address.searchParams.delete(GOOGLE_PARAMETER);
        window.history.replaceState(window.history.state, '', address);
        showMessage(readGoogleReturn(answer));
    }, []);

    return null;
}
