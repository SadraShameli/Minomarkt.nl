'use client';

import { hasLanguage, splitLocale } from '@minomarkt/shared/locale-path';
import { createNavigation } from 'next-intl/navigation';
import NextLink from 'next/link';
import { type ComponentProps, useState } from 'react';

import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import { isUnder } from '~/lib/paths';
import { folders } from '~/lib/routes';

import { routing } from './routing';

type LinkProps = Omit<ComponentProps<typeof NextLink>, 'locale'>;

const { Link: LinkInLanguage } = createNavigation(routing);

const OF_ONE_VISITOR = [
    folders.account,
    folders.cart,
    folders.checkout,
    folders.newsletter,
    folders.ownData,
    folders.shopMailbox,
    folders.stockAlert,
    folders.stopMessages,
    USUAL_ADDRESSES.welcome,
] as const;

export function mayLoadAhead({
    href,
    target = '_self',
}: Pick<LinkProps, 'href' | 'target'>): boolean {
    if (
        typeof href !== 'string' ||
        !href.startsWith('/') ||
        href.includes('?') ||
        !hasLanguage(href) ||
        target !== '_self'
    ) {
        return false;
    }
    const [path = ''] = splitLocale(href).pathname.split('#', 1);
    return !OF_ONE_VISITOR.some((folder) => isUnder(path, folder));
}

export function Link({
    href,
    onFocus,
    onPointerEnter,
    prefetch,
    ...props
}: LinkProps) {
    const [isReached, setIsReached] = useState(false);
    const Shown =
        typeof href === 'string' && !hasLanguage(href)
            ? NextLink
            : LinkInLanguage;
    const isAhead =
        prefetch === undefined && mayLoadAhead({ href, target: props.target });

    return (
        <Shown
            href={href}
            {...props}
            onFocus={(event) => {
                setIsReached(true);
                onFocus?.(event);
            }}
            onPointerEnter={(event) => {
                setIsReached(true);
                onPointerEnter?.(event);
            }}
            prefetch={isAhead ? isReached : prefetch}
        />
    );
}
