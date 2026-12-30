'use client';

import { useTranslations } from 'next-intl';
import { type PointerEvent, type RefObject, useRef } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { hasReducedMotion } from '~/components/motion/reduced';
import type { PageLink } from '~/components/page/arrow-link';
import { Button } from '~/components/ui/button';
import { CopyState, useCopy } from '~/lib/use-copy';
import { cn } from '~/lib/utils';

import { useWelcomeState } from './use-welcome-state';
import { WelcomeConditions, WelcomeNote } from './welcome-parts';
import { type Offer, WelcomeState } from './welcome-state';

const LABELS = {
    [CopyState.Copied]: 'copied',
    [CopyState.Ready]: 'tear',
    [CopyState.Selected]: 'selected',
} as const;

const TORN_OFF = 110;
const SMALLEST_PULL = 8;

function useTearing(tear: () => void) {
    const start = useRef<number | null>(null);
    const pulled = useRef(0);

    function show(part: HTMLElement, share: number): void {
        part.style.setProperty('--pulled', String(share));
    }

    function take(event: PointerEvent<HTMLElement>): void {
        if (event.button === 0) {
            start.current = event.clientX;
            pulled.current = 0;
        }
    }

    function pull({
        clientX,
        currentTarget,
        pointerId,
    }: PointerEvent<HTMLElement>): void {
        if (start.current === null) {
            return;
        }
        const forward =
            getComputedStyle(currentTarget).direction === 'rtl' ? -1 : 1;
        pulled.current = (clientX - start.current) * forward;
        if (pulled.current < SMALLEST_PULL) {
            return;
        }
        currentTarget.setPointerCapture(pointerId);
        currentTarget.dataset.held = '';
        if (!hasReducedMotion()) {
            show(currentTarget, Math.min(1, pulled.current / TORN_OFF));
        }
        if (pulled.current >= TORN_OFF) {
            letGo(currentTarget);
            tear();
        }
    }

    function letGo(part: HTMLElement): void {
        start.current = null;
        delete part.dataset.held;
        show(part, 0);
    }

    return {
        onPointerCancel: (event: PointerEvent<HTMLElement>) =>
            letGo(event.currentTarget),
        onPointerDown: take,
        onPointerMove: pull,
        onPointerUp: (event: PointerEvent<HTMLElement>) =>
            letGo(event.currentTarget),
    };
}

function GiftCode({
    copy,
    offer: { code },
    state,
    value,
}: Pick<ReturnType<typeof useCopy>, 'copy' | 'state'> & {
    readonly offer: Offer;
    readonly value: RefObject<HTMLElement | null>;
}) {
    const t = useTranslations('offers.welcome');

    return (
        <>
            <span>{t('code')}</span>
            <strong
                className="text-[44px] leading-none font-extrabold desktop:text-[50px]"
                dir="ltr"
                ref={value}
            >
                {code}
            </strong>
            <Button
                className="noscript:hidden"
                onClick={() => void copy()}
                variant="outline"
            >
                {t(LABELS[state])}
            </Button>
            <span className="sr-only" role="status">
                {state === CopyState.Ready ? '' : t(LABELS[state])}
            </span>
        </>
    );
}

export function WelcomeGift({
    amount,
    offer,
    order,
}: {
    readonly amount: string;
    readonly offer: Offer;
    readonly order: PageLink;
}) {
    const t = useTranslations('offers.welcome');
    const cart = useTranslations('cart.welcome');
    const state = useWelcomeState();
    const value = useRef<HTMLElement>(null);
    const copying = useCopy(offer.code, value);
    const tearing = useTearing(() => void copying.copy());
    const isTorn = copying.state !== CopyState.Ready;

    return (
        <Enter
            className="grid text-white focus-on-dark desktop:grid-cols-[minmax(0,1fr)_340px]"
            data-tone="dark"
            effect={EntranceEffect.Card}
        >
            <div className="grid items-center gap-6 rounded-t-[28px] bg-primary-700 px-6 py-8 desktop:rounded-none desktop:rounded-s-[40px] desktop:p-9 desktop:ticket-notch desktop:[--notch-side:1] min-[1181px]:grid-cols-[auto_minmax(0,1fr)] min-[1181px]:gap-x-14 min-[1181px]:px-14 min-[1181px]:py-13">
                <p
                    className="text-[clamp(96px,13vw,210px)] leading-[0.9] font-extrabold tracking-[-0.04em]"
                    dir="ltr"
                >
                    {amount}
                </p>
                <div className="grid gap-4.5">
                    <h2 className="text-[clamp(27px,3vw,46px)] leading-none font-extrabold tracking-[-0.025em] text-balance">
                        {t('ticket')}
                    </h2>
                    {state === WelcomeState.Available && (
                        <p className="font-bold text-pretty desktop:text-[20px]">
                            {cart(state)}
                        </p>
                    )}
                    <WelcomeConditions offer={offer} />
                </div>
            </div>
            <div
                className={cn(
                    'relative grid origin-top-left touch-pan-y content-center justify-items-center gap-4.5 rounded-b-[28px] bg-primary-700 px-6 py-8 text-center transition-[translate,rotate] duration-700 ease-soft select-none before:absolute before:inset-x-5 before:top-0 before:h-1 before:bg-[radial-gradient(circle_2px,var(--color-primary-200)_96%,transparent)] before:bg-size-[12px_4px] data-held:transition-none desktop:origin-top-left desktop:rounded-none desktop:rounded-e-[40px] desktop:px-8 desktop:py-11 desktop:ticket-notch desktop:[--notch-side:-1] desktop:before:inset-x-auto desktop:before:inset-y-6.5 desktop:before:start-0 desktop:before:h-auto desktop:before:w-1 desktop:before:bg-size-[4px_12px] rtl:origin-top-right',
                    'translate-x-[calc(var(--pulled,0)*46px*var(--forward))] rotate-[calc(var(--pulled,0)*-9deg*var(--forward))]',
                    state === WelcomeState.Available &&
                        'cursor-grab data-held:cursor-grabbing',
                    isTorn &&
                        'translate-y-3 rotate-[calc(1.6deg*var(--forward))] desktop:translate-x-[calc(22px*var(--forward))] desktop:translate-y-0 desktop:rotate-[calc(3deg*var(--forward))]',
                )}
                {...(state === WelcomeState.Available ? tearing : {})}
            >
                {state === WelcomeState.Available ? (
                    <GiftCode {...copying} offer={offer} value={value} />
                ) : (
                    <WelcomeNote order={order} state={state} />
                )}
            </div>
        </Enter>
    );
}
