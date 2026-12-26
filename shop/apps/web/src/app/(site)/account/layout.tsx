import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { GoogleAnswer } from '~/features/account/google/google-answer';

export const metadata: Metadata = {
    robots: { follow: false, index: false },
    title: 'Mijn account',
};

export default function AccountLayout({ children }: { children: ReactNode }) {
    return (
        <>
            <main>{children}</main>
            <GoogleAnswer />
        </>
    );
}
