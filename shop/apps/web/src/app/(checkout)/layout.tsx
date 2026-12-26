import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { PageBase } from '~/components/frame/page-base';
import { CONTENT_ID, SkipLink } from '~/components/frame/skip-link';
import { CheckoutHeader } from '~/features/checkout/checkout-header';
import { CheckoutPartsProvider } from '~/features/checkout/checkout-parts';
import { OrderAgainMessages } from '~/features/order-again';

export const metadata: Metadata = {
    robots: { follow: false, index: false },
    title: 'Afrekenen',
};

export default function CheckoutLayout({
    children,
}: {
    children: ReactNode;
}) {
    return (
        <PageBase>
            <SkipLink />
            <CheckoutPartsProvider>
                <CheckoutHeader />
                <main id={CONTENT_ID}>{children}</main>
                <OrderAgainMessages />
            </CheckoutPartsProvider>
        </PageBase>
    );
}
