import { hasLanguage } from '@minomarkt/shared/locale-path';
import type { Locale } from '@minomarkt/shared/values/locale';
import { createNavigation } from 'next-intl/navigation';
import NextLink from 'next/link';
import type { ComponentProps } from 'react';

import { routing } from './routing';

const navigation = createNavigation(routing);

type Redirect = (target: {
    readonly href: string;
    readonly locale: Locale;
}) => never;

export const { usePathname, useRouter } = navigation;

export const permanentRedirect: Redirect = navigation.permanentRedirect;

export const redirect: Redirect = navigation.redirect;

export function Link({
    href,
    ...props
}: Omit<ComponentProps<typeof NextLink>, 'locale'>) {
    const Shown =
        typeof href === 'string' && !hasLanguage(href)
            ? NextLink
            : navigation.Link;

    return <Shown href={href} {...props} />;
}
