'use client';

import { Check } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import type { PageLink } from '~/components/page/arrow-link';
import { ButtonLink } from '~/components/page/button-link';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { conditionsOf, type Offer, WelcomeState } from './welcome-state';

export function WelcomeConditions({
    className,
    offer,
}: {
    readonly className?: string;
    readonly offer: Offer;
}) {
    const t = useTranslations('cart.welcome');
    const locale = useLocale();

    return (
        <ul className={cn('grid gap-2 leading-[1.35]', className)}>
            {conditionsOf(offer, t, locale).map((condition) => (
                <Enter
                    className="grid grid-cols-[var(--spacing-size-20-22)_minmax(0,1fr)] gap-space-9-10 text-pretty"
                    effect={EntranceEffect.Slide}
                    key={condition}
                    render={<li />}
                >
                    <span className="h-size-20-22 text-primary-300 in-entering:animate-enter-mark">
                        <Check className="size-size-20-22 [stroke-width:2.8]" />
                    </span>
                    {unbroken(condition)}
                </Enter>
            ))}
        </ul>
    );
}

export function WelcomeNote({
    order,
    state,
}: {
    readonly order: PageLink;
    readonly state: WelcomeState;
}): ReactNode {
    const t = useTranslations('cart.welcome');
    const stamp = useTranslations('offers.welcome');

    if (state === WelcomeState.Available) {
        return null;
    }
    const next =
        state === WelcomeState.Applied
            ? { title: t('toCart'), url: routes.cart }
            : order;
    return (
        <div className="grid justify-items-center gap-4.5">
            <p className="flex items-center gap-3 text-[34px] leading-none font-extrabold tracking-[-0.02em] desktop:text-[42px]">
                <Check className="size-[0.9em] [stroke-width:3]" />
                {stamp(state)}
            </p>
            <p className="max-w-[24em] leading-[1.35] text-balance">
                {t(state)}
            </p>
            <ButtonLink href={next.url} prefetch={false} variant="outline">
                {next.title}
            </ButtonLink>
        </div>
    );
}
