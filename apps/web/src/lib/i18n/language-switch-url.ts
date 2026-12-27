import { explicitLocalePath } from '@minomarkt/shared/locale-path';
import type { Locale } from '@minomarkt/shared/values/locale';

const CHOICE = 'taal=1';
const CHOICE_AT_END = new RegExp(`[?&]${CHOICE}$`);

export function hasLanguageChoice(search: string): boolean {
    return CHOICE_AT_END.test(search);
}

export function withoutLanguageChoice(search: string): string {
    return search.replace(CHOICE_AT_END, '');
}

export function languageSwitchUrl(
    { hash, pathname, search }: Pick<Location, 'hash' | 'pathname' | 'search'>,
    locale: Locale,
): string {
    const mark = `${search === '' ? '?' : '&'}${CHOICE}`;
    return explicitLocalePath(`${pathname}${search}${mark}${hash}`, locale);
}
