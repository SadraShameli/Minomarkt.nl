import { Locale } from '@minomarkt/shared/values/locale';

export function inSentence(words: string, locale: Locale): string {
    return locale === Locale.Dutch ? words.toLocaleLowerCase(locale) : words;
}
