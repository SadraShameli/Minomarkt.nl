import '~/app/globals.css';

import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
    robots: { follow: false, index: false },
};

export default function FileLayout({ children }: { children: ReactNode }) {
    return (
        <html lang="nl">
            <body>{children}</body>
        </html>
    );
}
