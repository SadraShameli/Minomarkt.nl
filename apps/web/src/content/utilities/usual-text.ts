import { DEFAULT_LOCALE, localeOr } from '@minomarkt/shared/values/locale';

import { type Messages, messagesIn } from '~/lib/i18n/messages';

export function usualText(read: (texts: Messages['pages']) => string) {
    return ({ locale }: { readonly locale?: string }): string =>
        read(messagesIn(localeOr(locale, DEFAULT_LOCALE)).pages);
}
