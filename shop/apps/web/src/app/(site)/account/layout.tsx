import type { Metadata } from 'next';
import { type ReactNode, Suspense } from 'react';

import { PassedMessages } from '~/components/messages/passed-messages';
import { AccountQuestion } from '~/features/account/frame/account-question';
import { GoogleAnswer } from '~/features/account/google/google-answer';
import { AllergenQuestion } from '~/features/account/server/allergen-question';
import { OrderAgainMessages } from '~/features/order-again';

export const metadata: Metadata = {
    robots: { follow: false, index: false },
    title: 'Mijn account',
};

export default function AccountLayout({ children }: { children: ReactNode }) {
    return (
        <AccountQuestion
            question={
                <Suspense>
                    <AllergenQuestion />
                </Suspense>
            }
        >
            <main>{children}</main>
            <PassedMessages />
            <GoogleAnswer />
            <OrderAgainMessages />
        </AccountQuestion>
    );
}
