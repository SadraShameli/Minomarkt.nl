'use client';

import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type RefObject, useRef } from 'react';

import type { PageLink } from '~/components/page/arrow-link';
import { ButtonLink } from '~/components/page/button-link';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { useWelcomeState } from '~/features/cart/welcome/use-welcome-state';
import { WelcomeConditions } from '~/features/cart/welcome/welcome-parts';
import {
    type Offer,
    WelcomeState,
} from '~/features/cart/welcome/welcome-state';
import { routes } from '~/lib/routes';
import { CopyState, useCopy } from '~/lib/use-copy';
import { cn } from '~/lib/utils';

import { PHOTO_ARRIVES, WORDS_ARRIVE } from './offer-panel';

const LABELS = {
    [CopyState.Copied]: 'copied',
    [CopyState.Ready]: 'copy',
    [CopyState.Selected]: 'selected',
} as const;

function SmallTicket({
    amount,
    code,
    state,
    value,
}: {
    readonly amount: string;
    readonly code: string;
    readonly state: WelcomeState;
    readonly value: RefObject<HTMLElement | null>;
}) {
    const t = useTranslations('offers');
    const isUsed = state === WelcomeState.Used;

    return (
        <div
            className={cn(
                PHOTO_ARRIVES,
                '@container grid aspect-square -rotate-3 grid-rows-[1fr_auto] overflow-clip rounded-[24px] text-center desktop:rounded-[32px]',
                isUsed
                    ? 'bg-primary-300 text-primary-950'
                    : 'bg-primary-700 text-white',
            )}
        >
            <p className="grid content-center justify-items-center gap-1 leading-none font-bold">
                <span
                    className="text-[32cqi] font-extrabold tracking-[-0.04em]"
                    dir="ltr"
                >
                    {amount}
                </span>
                <span className="text-[9cqi]">{t('discount')}</span>
            </p>
            <p className="relative grid min-h-[30cqi] place-items-center px-3 text-[13cqi] leading-none font-extrabold before:absolute before:inset-x-4 before:top-0 before:h-1 before:bg-[radial-gradient(circle_2px,var(--color-primary-200)_96%,transparent)] before:bg-size-[12px_4px]">
                {state === WelcomeState.Available ? (
                    <strong className="font-extrabold" dir="ltr" ref={value}>
                        {code}
                    </strong>
                ) : (
                    <span className="flex items-center gap-[0.35em] text-[10cqi]">
                        <Check className="size-[1.1em] [stroke-width:3]" />
                        {t(`welcome.${state}`)}
                    </span>
                )}
            </p>
        </div>
    );
}

function CopyButton({ copy, state }: ReturnType<typeof useCopy>) {
    const t = useTranslations('offers.welcome');

    return (
        <>
            <Button
                className="max-desktop:w-full max-desktop:px-3 noscript:hidden"
                onClick={() => void copy()}
                variant="dark"
            >
                {t(LABELS[state])}
            </Button>
            <span className="sr-only" role="status">
                {state === CopyState.Ready ? '' : t(LABELS[state])}
            </span>
        </>
    );
}

export function WelcomePanel({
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
    const isUsed = state === WelcomeState.Used;
    const isAvailable = state === WelcomeState.Available;
    const next = isUsed ? order : { title: cart('toCart'), url: routes.cart };

    return (
        <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)] items-center gap-4 desktop:gap-x-7 desktop:gap-y-4.5 min-[1181px]:grid-cols-[224px_minmax(0,1fr)]">
            <SmallTicket
                amount={amount}
                code={offer.code}
                state={state}
                value={value}
            />
            <div
                className={cn(
                    WORDS_ARRIVE,
                    'grid justify-items-start gap-3 desktop:gap-4',
                )}
            >
                {!isUsed && (
                    <Badge
                        className="h-auto bg-primary-950 px-3.5 py-1.5 font-bold text-white"
                        size="lg"
                    >
                        {t('first')}
                    </Badge>
                )}
                <h2 className="text-[clamp(23px,2.3vw,36px)] leading-[1.05] font-extrabold tracking-[-0.02em] text-balance wrap-break-word">
                    {isUsed ? t('usedTitle') : t('table', { amount })}
                </h2>
                {state === WelcomeState.Applied && (
                    <p className="text-15-16 leading-[1.4]">{cart(state)}</p>
                )}
                {isAvailable ? (
                    <CopyButton {...copying} />
                ) : (
                    <ButtonLink
                        className="max-desktop:w-full max-desktop:px-3"
                        href={next.url}
                        prefetch={false}
                        variant="dark"
                    >
                        {next.title}
                    </ButtonLink>
                )}
            </div>
            {!isUsed && (
                <WelcomeConditions
                    className="col-span-full text-15-16 [&_svg]:text-primary-600"
                    offer={offer}
                />
            )}
        </div>
    );
}
