'use client';

import { useEffect } from 'react';

import { PRESSES_READY } from './keep-presses';

export function PressesReady() {
    useEffect(() => {
        document.dispatchEvent(new Event(PRESSES_READY));
    }, []);

    return null;
}
