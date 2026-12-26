import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import '../globals.css';

export const metadata: Metadata = { title: 'Minomarkt' };

export default function SiteLayout({ children }: { children: ReactNode }) {
    return (
        <html data-scroll-behavior="smooth" lang="nl">
            <body>{children}</body>
        </html>
    );
}
