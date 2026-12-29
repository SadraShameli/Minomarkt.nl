'use client';

import { amountText } from '@minomarkt/shared/amounts';
import { useLocale, useTranslations } from 'next-intl';

import { ButtonLink } from '~/components/page/button-link';
import { GlidingNumber, Waiting, WaitingPart } from '~/components/page/waiting';
import { routes } from '~/lib/routes';
import { cn } from '~/lib/utils';

import { useOrderActions } from './order-actions';
import { useVisitor } from './visitor';

export function useFilledCart(): boolean {
    const { countOf } = useOrderActions();
    const { mayOrder } = useVisitor();
    return mayOrder && countOf() > 0;
}

export function CartLink({ className }: { readonly className?: string }) {
    const t = useTranslations('common.cart');
    const frame = useTranslations('frame');
    const locale = useLocale();
    const { countOf, totalOf } = useOrderActions();
    const count = countOf();
    const { cents, isWaiting } = totalOf();

    return (
        <ButtonLink
            className={cn(
                'gap-space-11-12 max-[359px]:gap-1.5 max-[359px]:px-3 max-[359px]:text-[14px]',
                className,
            )}
            href={routes.cart}
            prefetch={false}
            size="bar"
            variant="dark"
        >
            {t('view')}
            <span className="min-w-size-28-30 rounded-pill bg-white px-2 text-center text-15-16 leading-(--spacing-size-28-30) font-bold text-primary-950 tabular-nums">
                <span aria-hidden>{count}</span>
                <span className="sr-only">{frame('cartCount', { count })}</span>
            </span>
            {cents !== null && (
                <Waiting
                    className="tabular-nums"
                    isWaiting={isWaiting}
                    render={<span />}
                >
                    <WaitingPart>
                        <GlidingNumber>
                            {amountText(cents, { locale })}
                        </GlidingNumber>
                    </WaitingPart>
                </Waiting>
            )}
        </ButtonLink>
    );
}

export function CartLinkAbove({ className }: { readonly className?: string }) {
    return (
        useFilledCart() && (
            <div
                className={cn(
                    'absolute inset-x-0 bottom-full mb-2 flex justify-center',
                    className,
                )}
                data-cart-link-above=""
            >
                <CartLink className="shadow-float" />
            </div>
        )
    );
}
