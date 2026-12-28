'use client';

import type { ComponentProps } from 'react';

import { Link } from '~/lib/i18n/navigation';
import { openHere } from '~/lib/i18n/open-here';

import { expectFocus } from './opened-title';

export function loadForm(): Promise<unknown> {
    return import('./address-form');
}

function prepare(): void {
    loadForm().catch(() => undefined);
}

interface OpeningLinkProps extends Omit<
    ComponentProps<typeof Link>,
    'href' | 'onFocus' | 'onNavigate' | 'onPointerEnter' | 'scroll'
> {
    readonly href: string;
}

export function OpeningLink({ href, ...props }: OpeningLinkProps) {
    return (
        <Link
            {...props}
            href={href}
            onFocus={prepare}
            onNavigate={(event) => {
                event.preventDefault();
                expectFocus();
                openHere(href);
            }}
            onPointerEnter={prepare}
            scroll={false}
        />
    );
}
