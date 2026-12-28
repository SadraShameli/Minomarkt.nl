import type { Locale } from '@minomarkt/shared/values/locale';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';

import { messagesIn } from '~/lib/i18n/messages';

function refuseMissing(error: Error): never {
    throw error;
}

export function withMessages(locale: Locale, children: ReactNode): ReactNode {
    return (
        <NextIntlClientProvider
            locale={locale}
            messages={messagesIn(locale)}
            onError={refuseMissing}
            timeZone="Europe/Amsterdam"
        >
            {children}
        </NextIntlClientProvider>
    );
}
