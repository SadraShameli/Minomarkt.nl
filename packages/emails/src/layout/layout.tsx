import {
    DEFAULT_LOCALE,
    directionOf,
    type Locale,
} from '@minomarkt/shared/values/locale';
import type { ReactNode } from 'react';

import { MailLayout } from '../base/mail-layout.tsx';
import type { ShopDetails } from '../define.ts';

interface MailProps {
    children: ReactNode;
    locale?: Locale;
    preview: string;
    shop: ShopDetails;
    title: string;
}

export function Mail({
    children,
    locale = DEFAULT_LOCALE,
    preview,
    shop,
    title,
}: MailProps) {
    return (
        <MailLayout
            details={{ locale, shop }}
            direction={directionOf(locale)}
            language={locale}
            preview={preview}
            title={title}
        >
            {children}
        </MailLayout>
    );
}
