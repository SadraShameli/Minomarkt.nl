'use client';

import { useEffect } from 'react';

import { MessageSource, showMessage } from '~/components/messages';
import { decodeCookie, readCookie } from '~/features/consent/choice';
import { writeCookie } from '~/features/consent/write-cookie';

import {
    MESSAGES_COOKIE,
    type PassedMessage,
    readPassed,
} from './passed-message';

function takeMessages(): readonly PassedMessage[] {
    const value = readCookie(document.cookie, MESSAGES_COOKIE);
    if (value === null) {
        return [];
    }
    writeCookie(MESSAGES_COOKIE, '', 0);
    return readPassed(decodeCookie(value));
}

export function ArrivedMessages() {
    useEffect(() => {
        for (const message of takeMessages()) {
            showMessage({
                ...message,
                source: MessageSource.Page,
                stays: true,
            });
        }
    }, []);

    return null;
}
