'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';

import { Icon, IconName } from '~/components/icons';
import { MARK_POPS } from '~/components/motion/details';
import { Digits } from '~/components/motion/digits';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ArrowLink, type PageLink } from '~/components/page/arrow-link';
import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import { useCart } from '~/features/cart/cart-provider';
import { CART_ADDRESS } from '~/features/cart/waiting-link';
import { useVisitor } from '~/features/menu';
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

const COPY_LABELS: Readonly<Record<CopyState, string>> = {
    [CopyState.Copied]: 'Gekopieerd',
    [CopyState.Ready]: 'Kopieer',
    [CopyState.Selected]: 'Geselecteerd',
};

const MESSAGES: Readonly<Record<WelcomeState, string>> = {
    [WelcomeState.Applied]: 'De welkomstkorting zit al in je winkelmandje.',
    [WelcomeState.Available]: 'Wordt automatisch toegepast in je winkelmandje.',
    [WelcomeState.Used]:
        'De welkomstkorting geldt alleen voor je eerste online bestelling.',
};

function useWelcomeState(): WelcomeState {
    const { cart } = useCart();
    const { isSignedIn } = useVisitor();
    const [isUsed, setIsUsed] = useState(false);

    useEffect(() => {
        if (!isSignedIn) {
            return undefined;
        }
        let isLeft = false;
        hasOrderedBefore().then(
            (answer) => {
                if (!isLeft) {
                    setIsUsed(answer);
                }
            },
            (error: unknown) => {
                reportError(error);
            },
        );
        return () => {
            isLeft = true;
        };
    }, [isSignedIn]);

    return welcomeState({
        hasOrderedBefore: isSignedIn && isUsed,
        isApplied: cart?.welcome.applied ?? false,
    });
}

function CodeToCopy({ code }: { readonly code: string }) {
    const value = useRef<HTMLElement>(null);
    const { copy, state } = useCopy(code, value);
    const label = COPY_LABELS[state];

    return (
        <div className="grid grid-cols-[auto_auto] items-center justify-start gap-x-space-14-16 gap-y-2 desktop:flex">
            <span className="col-span-full text-[16px] desktop:text-[18px]">
                Of gebruik de code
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
            effect={EntranceEffect.Item}
            render={<li />}
        >
            <span className={cn(MARK_POPS, 'h-size-20-22 text-primary-600')}>
                <Icon
                    className="size-size-20-22 [stroke-width:2.8]"
                    name={IconName.Check}
                />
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
    switch (state) {
        case WelcomeState.Applied: {
            return (
                <ArrowLink
                    link={{
                        title: 'Bekijk je winkelmandje',
                        url: CART_ADDRESS,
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
                    {MESSAGES[state]}
                </p>
                {state === WelcomeState.Available && (
                    <CodeToCopy code={offer.code} />
                )}
                <LinkOfState order={order} state={state} />
            </div>
            {!isUsed && (
                <ul className="grid gap-2 text-[15px] leading-[1.35] desktop:text-[length:inherit]">
                    {conditionsOf(offer).map((condition) => (
                        <Condition key={condition}>{condition}</Condition>
                    ))}
                </ul>
            )}
        </Enter>
    );
}
