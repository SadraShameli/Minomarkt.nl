import '~/app/globals.css';
import '~/features/menu-designs/screens.css';

import { DEFAULT_LOCALE } from '@minomarkt/shared/values/locale';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { LETTERS } from '~/fonts/fonts';
import { OtherLetters } from '~/fonts/other-letters';

export const metadata: Metadata = {
    robots: { follow: false, index: false },
};

export default function FileLayout({ children }: { children: ReactNode }) {
    return (
        <html className={LETTERS} lang={DEFAULT_LOCALE}>
            <head>
                <OtherLetters locale={DEFAULT_LOCALE} />
            </head>
            <body>{children}</body>
        </html>
    );
}
