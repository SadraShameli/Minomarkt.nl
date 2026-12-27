'use client';

import { type ComponentProps, useEffect } from 'react';

import { Link } from '~/lib/i18n/navigation';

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
