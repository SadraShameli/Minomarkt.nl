'use client';

import { localizedPath, splitLocale } from '@minomarkt/shared/locale-path';
import { useLocale } from 'next-intl';
import {
    usePathname as useNextPathname,
    useRouter as useNextRouter,
} from 'next/navigation';
import { useMemo } from 'react';

import { shownPath } from '~/lib/inside-paths';

import { openDocument, opensOwnDocument } from './own-document';

type Router = ReturnType<typeof useNextRouter>;

export function usePathname(): string {
    return shownPath(splitLocale(useNextPathname()).pathname);
}

export function useRouter(): Router {
    const router = useNextRouter();
    const locale = useLocale();
    return useMemo(
        () => ({
            ...router,
            prefetch: (...[href, options]: Parameters<Router['prefetch']>) => {
                router.prefetch(localizedPath(href, locale), options);
            },
            push: (...[href, options]: Parameters<Router['push']>) => {
                const address = localizedPath(href, locale);
                if (opensOwnDocument(address)) {
                    openDocument(address, false);
                } else {
                    router.push(address, options);
                }
            },
            replace: (...[href, options]: Parameters<Router['replace']>) => {
                const address = localizedPath(href, locale);
                if (opensOwnDocument(address)) {
                    openDocument(address, true);
                } else {
                    router.replace(address, options);
                }
            },
        }),
        [locale, router],
    );
}
