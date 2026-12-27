import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';

import { NoOrderBar } from '~/components/frame/no-order-bar';
import { PageBase } from '~/components/frame/page-base';
import { PageFooter } from '~/components/frame/page-footer';
import { CONTENT_ID, SkipLink } from '~/components/frame/skip-link';
import { ArrivedMessages } from '~/components/messages/arrived-messages';
import { PartMessages } from '~/components/part-messages';
import { CheckoutHeader } from '~/features/checkout/checkout-header';
import { CheckoutPartsProvider } from '~/features/checkout/checkout-parts';
import { buildOnlyLocale } from '~/lib/build-only';
import { NONCE_HEADER } from '~/lib/checkout-policy';

export const generateStaticParams = buildOnlyLocale;
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('checkout');
    return {
        robots: { follow: false, index: false },
        title: t('title'),
    };
}

export default async function CheckoutLayout({
    children,
}: {
    children: ReactNode;
}) {
    const nonce = (await headers()).get(NONCE_HEADER) ?? undefined;

    return (
        <PageBase nonce={nonce}>
            <SkipLink />
            <PartMessages parts={['cart', 'checkout', 'order']}>
                <CheckoutPartsProvider>
                    <CheckoutHeader />
                    <main data-clarity-mask="true" id={CONTENT_ID}>
                        {children}
                    </main>
                    <PageFooter />
                    <ArrivedMessages />
                    <NoOrderBar />
                </CheckoutPartsProvider>
            </PartMessages>
        </PageBase>
    );
}
