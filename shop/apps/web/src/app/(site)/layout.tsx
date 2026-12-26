import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: 'Minomarkt' };

export default function SiteLayout({ children }: { children: ReactNode }) {
    return (
        <html lang="nl">
            <body>{children}</body>
        </html>
    );
}
