'use client';

import { useEffect } from 'react';

import { showMessage } from '~/components/messages';

import { takeMessages } from './kept-messages';

export function OrderAgainMessages() {
    useEffect(() => {
        for (const message of takeMessages()) {
            showMessage({ ...message, source: 'page', stays: true });
        }
    }, []);

    return null;
}
