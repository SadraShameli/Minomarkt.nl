import { explicitLocalePath } from '@minomarkt/shared/locale-path';
import type { Locale } from '@minomarkt/shared/values/locale';

export function languageSwitchUrl(
    { hash, pathname, search }: Pick<Location, 'hash' | 'pathname' | 'search'>,
    locale: Locale,
): string {
    return explicitLocalePath(`${pathname}${search}${hash}`, locale);
}
