'use client';

import { useEffect } from 'react';

import { usePart } from '~/lib/on-demand';

import { shownMessages } from './messages';

const FIRST_PRESSES = ['keydown', 'pointerdown'] as const;

function prepare(): void {
    shownMessages.load().catch(() => undefined);
}

export function MessagesPlace() {
    const messages = usePart(shownMessages);

    useEffect(() => {
        for (const press of FIRST_PRESSES) {
            window.addEventListener(press, prepare, { once: true });
        }
        return () => {
            for (const press of FIRST_PRESSES) {
                window.removeEventListener(press, prepare);
            }
        };
    }, []);

    return messages && <messages.Toaster />;
}
