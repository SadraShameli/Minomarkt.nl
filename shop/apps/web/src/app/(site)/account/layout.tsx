import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
    robots: { follow: false, index: false },
    title: 'Mijn account',
};

export default function AccountLayout({ children }: { children: ReactNode }) {
    return children;
}
