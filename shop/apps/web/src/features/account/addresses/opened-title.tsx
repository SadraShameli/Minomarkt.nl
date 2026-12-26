'use client';

import Link from 'next/link';
import { type ComponentProps, useEffect } from 'react';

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

export function OpeningLink(
    props: Omit<ComponentProps<typeof Link>, 'onNavigate' | 'scroll'>,
) {
    return <Link {...props} onNavigate={expectFocus} scroll={false} />;
}
