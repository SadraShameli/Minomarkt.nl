import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { PageBase } from '~/components/frame/page-base';
import { buttonVariants } from '~/components/ui/button';
import { CheckoutHeader } from '~/features/checkout/checkout-header';
import { CheckoutPartsProvider } from '~/features/checkout/checkout-parts';
import { cn } from '~/lib/utils';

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
            <a
                className={cn(
                    buttonVariants(),
                    'fixed top-3 left-3 z-80 not-focus:sr-only',
                )}
                href="#content"
            >
                Naar inhoud
            </a>
            <CheckoutPartsProvider>
                <CheckoutHeader />
                <main id="content">{children}</main>
            </CheckoutPartsProvider>
        </PageBase>
    );
}
