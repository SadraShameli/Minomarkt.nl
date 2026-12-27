import type { Locale } from '@minomarkt/shared/values/locale';
import { createNavigation } from 'next-intl/navigation';

import { routing } from './routing';

const navigation = createNavigation(routing);

type Redirect = (target: {
    readonly href: string;
    readonly locale: Locale;
}) => never;

export const { Link, usePathname, useRouter } = navigation;

export const permanentRedirect: Redirect = navigation.permanentRedirect;

export const redirect: Redirect = navigation.redirect;
