import type { Metadata } from 'next';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';

import { PageBase } from '~/components/frame/page-base';
import { PageFooter } from '~/components/frame/page-footer';
import { CONTENT_ID, SkipLink } from '~/components/frame/skip-link';
import { ArrivedMessages } from '~/components/messages/arrived-messages';
import { CheckoutHeader } from '~/features/checkout/checkout-header';
import { CheckoutPartsProvider } from '~/features/checkout/checkout-parts';
import { NONCE_HEADER } from '~/lib/checkout-policy';

export const metadata: Metadata = {
    robots: { follow: false, index: false },
    title: 'Afrekenen',
};

export default async function CheckoutLayout({
    children,
}: {
    children: ReactNode;
}) {
    const nonce = (await headers()).get(NONCE_HEADER) ?? undefined;

    return (
        <PageBase nonce={nonce}>
            <SkipLink />
            <CheckoutPartsProvider>
                <CheckoutHeader />
                <main id={CONTENT_ID}>{children}</main>
                <PageFooter />
                <ArrivedMessages />
            </CheckoutPartsProvider>
        </PageBase>
    );
}
