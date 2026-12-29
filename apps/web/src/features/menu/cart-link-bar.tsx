'use client';

import { useTranslations } from 'next-intl';

import { PageBar } from '~/components/frame/page-bar';
import { ButtonLink } from '~/components/page/button-link';
import { useOrderActions } from '~/features/menu/order-actions';
import { routes } from '~/lib/routes';

export function CartLinkBar() {
    const t = useTranslations('menu.catalogue');
    const cartName = useTranslations('frame')('cart');
    const { countOf } = useOrderActions();
    const count = countOf();

    return count === 0 ? null : (
        <PageBar
            aria-label={cartName}
            className="in-[body:has([data-sonner-toast])]:invisible in-[body:has([data-sonner-toast])]:opacity-0 max-[1000px]:hidden"
            role="navigation"
        >
            <ButtonLink
                className="gap-space-11-12"
                href={routes.cart}
                prefetch={false}
                size="bar"
                variant="dark"
            >
                {t('toCart')}
                <span className="min-w-size-28-30 rounded-pill bg-white px-2 text-center text-15-16 leading-(--spacing-size-28-30) font-bold text-primary-950 tabular-nums">
                    {count}
                </span>
            </ButtonLink>
        </PageBar>
    );
}
