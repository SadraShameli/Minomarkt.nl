'use client';

import { localizedPath, splitLocale } from '@minomarkt/shared/locale-path';
import { useLocale } from 'next-intl';
import {
    usePathname as useNextPathname,
    useRouter as useNextRouter,
} from 'next/navigation';
import { useMemo } from 'react';

import { shownPath } from '~/lib/inside-paths';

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
                router.push(localizedPath(href, locale), options);
            },
            replace: (...[href, options]: Parameters<Router['replace']>) => {
                router.replace(localizedPath(href, locale), options);
            },
        }),
        [locale, router],
    );
}
