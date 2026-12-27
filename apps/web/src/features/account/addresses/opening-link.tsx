'use client';

import type { ComponentProps } from 'react';

import { Link } from '~/lib/i18n/navigation';

import { expectFocus } from './opened-title';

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
