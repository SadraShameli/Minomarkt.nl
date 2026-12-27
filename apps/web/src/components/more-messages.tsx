'use client';

import { NextIntlClientProvider, useLocale, useMessages } from 'next-intl';
import type { ReactNode } from 'react';

import type { Messages } from '~/lib/i18n/messages';

export function MoreMessages({
    children,
    messages,
}: {
    readonly children: ReactNode;
    readonly messages: Partial<Messages>;
}) {
    return (
        <NextIntlClientProvider
            locale={useLocale()}
            messages={{ ...useMessages(), ...messages }}
        >
            {children}
        </NextIntlClientProvider>
    );
}
