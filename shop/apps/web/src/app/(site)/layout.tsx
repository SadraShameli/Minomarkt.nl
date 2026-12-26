import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { PageBase } from '~/components/frame/page-base';

export const metadata: Metadata = { title: 'Minomarkt' };

export default function SiteLayout({ children }: { children: ReactNode }) {
    return <PageBase>{children}</PageBase>;
}
