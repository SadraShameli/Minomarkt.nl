import '~/app/globals.css';
import '~/features/menu-designs/screens.css';

import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { LETTERS } from '~/fonts/fonts';

export const metadata: Metadata = {
    robots: { follow: false, index: false },
};

export default function FileLayout({ children }: { children: ReactNode }) {
    return (
        <html className={LETTERS} lang="nl">
            <body>{children}</body>
        </html>
    );
}
