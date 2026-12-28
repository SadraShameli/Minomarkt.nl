'use client';

import { NextIntlClientProvider, useLocale, useMessages } from 'next-intl';
import type { ReactNode } from 'react';

import type { Messages } from '~/lib/i18n/messages';

export function MoreMessages({
    children,
    messages,
}: {
    readonly children: ReactNode;
    readonly messages: {
        readonly [Part in keyof Messages]?: Partial<Messages[Part]>;
    };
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
