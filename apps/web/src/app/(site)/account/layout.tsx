import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ArrivedMessages } from '~/components/messages/arrived-messages';
import { AccountQuestion } from '~/features/account/frame/account-question';
import { GoogleAnswer } from '~/features/account/google/google-answer';
import { AllergenQuestion } from '~/features/account/server/allergen-question';

export const metadata: Metadata = {
    robots: { follow: false, index: false },
    title: 'Mijn account',
};

export default function AccountLayout({ children }: { children: ReactNode }) {
    return (
        <AccountQuestion question={<AllergenQuestion />}>
            <main>{children}</main>
            <GoogleAnswer />
            <ArrivedMessages />
        </AccountQuestion>
    );
}
