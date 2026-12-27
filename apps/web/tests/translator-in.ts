import type { Locale } from '@minomarkt/shared/values/locale';
import { createTranslator } from 'use-intl/core';

import { type Messages, messagesIn } from '~/lib/i18n/messages';
import type { MessageNamespace, Translator } from '~/lib/i18n/translator';

export function translatorIn<Namespace extends MessageNamespace>(
    locale: Locale,
    namespace: Namespace,
): Translator<Namespace> {
    return createTranslator<Messages, Namespace>({
        locale,
        messages: messagesIn(locale),
        namespace,
    });
}
