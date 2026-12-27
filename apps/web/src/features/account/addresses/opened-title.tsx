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

function loadForm(): void {
    import('./address-form').catch(() => undefined);
}

export function OpeningLink(
    props: Omit<
        ComponentProps<typeof Link>,
        'onFocus' | 'onNavigate' | 'onPointerEnter' | 'scroll'
    >,
) {
    return (
        <Link
            {...props}
            onFocus={loadForm}
            onNavigate={expectFocus}
            onPointerEnter={loadForm}
            scroll={false}
        />
    );
}
