'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import { Check } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { Digits } from '~/components/motion/digits';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ArrowLink, type PageLink } from '~/components/page/arrow-link';
import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import { useCart } from '~/features/cart/cart-provider';
import { useVisitor } from '~/features/menu';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';
import { CopyState, useCopy } from '~/lib/use-copy';
import { cn } from '~/lib/utils';

import { hasOrderedBefore } from './ordered-before';
import {
    conditionsOf,
    type Offer,
    WelcomeState,
    welcomeState,
} from './welcome-state';

const COPY_LABELS = {
    [CopyState.Copied]: 'copied',
    [CopyState.Ready]: 'copy',
    [CopyState.Selected]: 'selected',
} as const;

function useWelcomeState(): WelcomeState {
    const { cart } = useCart();
    const { customerId } = useVisitor();
    const [usedBy, setUsedBy] = useState<Id | null>(null);

    useEffect(() => {
        if (customerId === null) {
            return undefined;
        }
        let isLeft = false;
        hasOrderedBefore().then(
            (answer) => {
                if (!isLeft) {
                    setUsedBy(answer ? customerId : null);
                }
            },
            (error: unknown) => {
                reportError(error);
            },
        );
        return () => {
            isLeft = true;
        };
    }, [customerId]);

    return welcomeState({
        hasOrderedBefore: customerId !== null && usedBy === customerId,
        isApplied: cart?.welcome.applied ?? false,
    });
}

function CodeToCopy({ code }: { readonly code: string }) {
    const t = useTranslations('cart.welcome');
    const value = useRef<HTMLElement>(null);
    const { copy, state } = useCopy(code, value);
    const label = t(COPY_LABELS[state]);

    return (
        <div className="grid grid-cols-[auto_auto] items-center justify-start gap-x-space-14-16 gap-y-2 desktop:flex">
            <span className="col-span-full text-[16px] desktop:text-[18px]">
                {t('orCode')}
            </span>
            <strong
                className="text-24-28 leading-[1.2] font-extrabold tracking-[0.02em] whitespace-nowrap"
                ref={value}
            >
                <Digits>{code}</Digits>
            </strong>
            <Button
                className="h-touch min-w-size-114-132 px-space-16-18 text-16-17 noscript:hidden"
                onClick={() => void copy()}
                variant="secondary"
            >
                {label}
            </Button>
            <span className="sr-only" role="status">
                {state === CopyState.Ready ? '' : label}
            </span>
        </div>
    );
}

function Condition({ children }: { readonly children: string }) {
    return (
        <Enter
            className="grid grid-cols-[var(--spacing-size-20-22)_minmax(0,1fr)] gap-space-9-10 text-pretty"
            effect={EntranceEffect.Slide}
            render={<li />}
        >
            <span className="h-size-20-22 text-primary-600 in-entering:animate-enter-mark">
                <Check className="size-size-20-22 [stroke-width:2.8]" />
            </span>
            {unbroken(children)}
        </Enter>
    );
}

function LinkOfState({
    order,
    state,
}: {
    readonly order: PageLink;
    readonly state: WelcomeState;
}): ReactNode {
    const t = useTranslations('cart.welcome');
    switch (state) {
        case WelcomeState.Applied: {
            return (
                <ArrowLink
                    link={{
                        title: t('toCart'),
                        url: routes.cart,
                    }}
                    prefetch={false}
                />
            );
        }
        case WelcomeState.Used: {
            return <ArrowLink link={order} />;
        }
        case WelcomeState.Available: {
            return null;
        }
    }
}

export function WelcomeTicket({
    offer,
    order,
}: {
    readonly offer: Offer;
    readonly order: PageLink;
}) {
    const t = useTranslations('cart.welcome');
    const locale = useLocale();
    const state = useWelcomeState();
    const isUsed = state === WelcomeState.Used;

    return (
        <Enter
            effect={EntranceEffect.Fold}
            render={
                <Card
                    className={cn(
                        'grid grid-cols-1 gap-4 rounded-[24px] px-4 py-4.5 desktop:items-center desktop:gap-x-12 desktop:gap-y-6 desktop:data-[size=default]:rounded-[32px] desktop:data-[size=default]:px-9 desktop:data-[size=default]:py-8',
                        !isUsed &&
                            'desktop:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] narrow:grid-cols-1',
                    )}
                />
            }
        >
            <div className="grid justify-items-start gap-space-9-10">
                <p className="text-[17px] leading-[1.3] font-bold text-balance desktop:text-[21px]">
                    {t(state)}
                </p>
                {state === WelcomeState.Available && (
                    <CodeToCopy code={offer.code} />
                )}
                <LinkOfState order={order} state={state} />
            </div>
            {!isUsed && (
                <ul className="grid gap-2 text-[15px] leading-[1.35] desktop:text-[length:inherit]">
                    {conditionsOf(offer, t, locale).map((condition) => (
                        <Condition key={condition}>{condition}</Condition>
                    ))}
                </ul>
            )}
        </Enter>
    );
}
