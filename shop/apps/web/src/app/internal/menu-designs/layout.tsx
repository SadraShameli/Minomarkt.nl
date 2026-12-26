import '~/app/globals.css';

import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
    robots: { follow: false, index: false },
};

export default function FileLayout({ children }: { children: ReactNode }) {
    return (
        <html
            className="bg-primary-50 has-data-[screen-theme=dark]:bg-primary-950"
            lang="nl"
        >
            <body className="bg-transparent">{children}</body>
        </html>
    );
}
