'use client';

import {
    hasLanguage,
    localizedPath,
    splitLocale,
} from '@minomarkt/shared/locale-path';
import { useLocale } from 'next-intl';
import NextLink, { useLinkStatus } from 'next/link';
import { type ComponentProps, useEffect, useState } from 'react';

import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import { isUnder } from '~/lib/paths';
import { folders } from '~/lib/routes';

type LinkProps = Omit<ComponentProps<typeof NextLink>, 'locale'>;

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

function LeavingPage() {
    const { pending } = useLinkStatus();

    useEffect(() => {
        if (!pending) {
            return undefined;
        }
        const { dataset } = document.documentElement;
        dataset.leaving = '';
        return () => {
            delete dataset.leaving;
        };
    }, [pending]);

    return null;
}

export function Link({
    children,
    href,
    onFocus,
    onPointerEnter,
    prefetch,
    ...props
}: LinkProps) {
    const [isReached, setIsReached] = useState(false);
    const locale = useLocale();
    const isAhead =
        prefetch === undefined && mayLoadAhead({ href, target: props.target });

    return (
        <NextLink
            href={
                typeof href === 'string' ? localizedPath(href, locale) : href
            }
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
        >
            {children}
            <LeavingPage />
        </NextLink>
    );
}
