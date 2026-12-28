import { localizedPath } from '@minomarkt/shared/locale-path';
import type { Locale } from '@minomarkt/shared/values/locale';
import { redirect as nextRedirect } from 'next/navigation';

export { Link } from './link';
export { usePathname, useRouter } from './use-navigation';

interface Target {
    readonly href: string;
    readonly locale: Locale;
}

export function redirect({ href, locale }: Target): never {
    nextRedirect(localizedPath(href, locale));
}
