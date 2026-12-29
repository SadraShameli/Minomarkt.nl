'use client';

import { useTranslations } from 'next-intl';

import { PageBar } from '~/components/frame/page-bar';

import { CartLink, useFilledCart } from './cart-link';

export function CartLinkBar({ className }: { readonly className?: string }) {
    const cartName = useTranslations('frame')('cart');

    return (
        useFilledCart() && (
            <PageBar
                aria-label={cartName}
                className={className}
                role="navigation"
            >
                <CartLink />
            </PageBar>
        )
    );
}
