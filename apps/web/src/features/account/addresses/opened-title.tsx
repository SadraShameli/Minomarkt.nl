'use client';

import { useEffect } from 'react';

let isFocusExpected = false;

export function expectFocus(): void {
    isFocusExpected = true;
}

export function FocusOpenedTitle({ titleId }: { readonly titleId: string }) {
    useEffect(() => {
        if (isFocusExpected) {
            isFocusExpected = false;
            document.getElementById(titleId)?.focus();
        }
    }, [titleId]);

    return null;
}
