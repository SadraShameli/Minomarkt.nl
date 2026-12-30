'use client';

import { useTranslations } from 'next-intl';
import { useRef } from 'react';

import type { PageLink } from '~/components/page/arrow-link';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { useWelcomeState } from '~/features/cart/welcome/use-welcome-state';
import {
    WelcomeConditions,
    WelcomeNote,
} from '~/features/cart/welcome/welcome-parts';
import {
    type Offer,
    WelcomeState,
} from '~/features/cart/welcome/welcome-state';
import { CopyState, useCopy } from '~/lib/use-copy';
import { cn } from '~/lib/utils';

import { ARRIVES } from './offer-panel';

const LABELS = {
    [CopyState.Copied]: 'copied',
    [CopyState.Ready]: 'copy',
    [CopyState.Selected]: 'selected',
} as const;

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
    const state = useWelcomeState();
    const value = useRef<HTMLElement>(null);
    const copying = useCopy(offer.code, value);

    return (
        <div
            className={cn(
                ARRIVES,
                'grid justify-items-start gap-3.5 desktop:gap-4.5',
            )}
        >
            <Badge
                className="h-auto bg-primary-950 px-3.5 py-1.5 font-bold text-white"
                size="lg"
            >
                {t('first')}
            </Badge>
            <h2 className="max-w-[18ch] text-[clamp(25px,2.7vw,42px)] leading-[1.05] font-extrabold tracking-[-0.02em] text-balance">
                {t('table', { amount })}
            </h2>
            {state === WelcomeState.Available ? (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
                    <strong
                        className="text-[34px] leading-none font-extrabold desktop:text-[42px]"
                        dir="ltr"
                        ref={value}
                    >
                        {offer.code}
                    </strong>
                    <Button
                        className="noscript:hidden"
                        onClick={() => void copying.copy()}
                        variant="dark"
                    >
                        {t(LABELS[copying.state])}
                    </Button>
                    <span className="sr-only" role="status">
                        {copying.state === CopyState.Ready
                            ? ''
                            : t(LABELS[copying.state])}
                    </span>
                </div>
            ) : (
                <WelcomeNote order={order} state={state} />
            )}
            <WelcomeConditions
                className="text-15-16 [&_svg]:text-primary-600"
                offer={offer}
            />
        </div>
    );
}
