'use client';

import { useEffect } from 'react';

import { PRESSES_READY } from './keep-presses';

export function PressesReady() {
    useEffect(() => {
        const timer = window.setTimeout(() => {
            document.dispatchEvent(new Event(PRESSES_READY));
        });

        return () => {
            window.clearTimeout(timer);
        };
    }, []);

    return null;
}
