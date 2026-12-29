'use client';

import { useTranslations } from 'next-intl';

import { PageBar } from '~/components/frame/page-bar';
import { cn } from '~/lib/utils';

import { CartLink } from './cart-link';
import { useOrderActions } from './order-actions';

export function CartLinkBar({ className }: { readonly className?: string }) {
    const cartName = useTranslations('frame')('cart');
    const { countOf } = useOrderActions();

    return countOf() === 0 ? null : (
        <PageBar
            aria-label={cartName}
            className={cn(
                'in-[body:has([data-sonner-toast])]:invisible in-[body:has([data-sonner-toast])]:opacity-0',
                className,
            )}
            role="navigation"
        >
            <CartLink />
        </PageBar>
    );
}
