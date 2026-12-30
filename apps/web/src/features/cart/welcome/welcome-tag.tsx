'use client';

import { useTranslations } from 'next-intl';
import { useRef } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { Swinging } from '~/components/motion/swinging';
import type { PageLink } from '~/components/page/arrow-link';
import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import { CopyState, useCopy } from '~/lib/use-copy';
import { PanelTitle } from '~/views/parts/panel-title';

import { useWelcomeState } from './use-welcome-state';
import { WelcomeConditions, WelcomeNote } from './welcome-parts';
import { type Offer, WelcomeState } from './welcome-state';

const LABELS = {
    [CopyState.Copied]: 'copied',
    [CopyState.Ready]: 'copy',
    [CopyState.Selected]: 'selected',
} as const;

function TagCode({ code }: { readonly code: string }) {
    const t = useTranslations('offers.welcome');
    const value = useRef<HTMLElement>(null);
    const { copy, state } = useCopy(code, value);

    return (
        <>
            <span>{t('code')}</span>
            <strong
                className="text-[clamp(44px,13vw,64px)] leading-none font-extrabold"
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

export function WelcomeTag({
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

    return (
        <div className="grid items-center gap-18 desktop:grid-cols-[minmax(0,1fr)_auto] desktop:gap-20">
            <div className="grid gap-5 desktop:gap-6">
                <PanelTitle className="desktop:text-[clamp(44px,5.6vw,88px)]">
                    {t('tag', { amount })}
                </PanelTitle>
                <WelcomeConditions offer={offer} />
            </div>
            <Swinging className="w-full max-w-[440px] justify-self-center desktop:w-[440px]">
                <Enter effect={EntranceEffect.Card}>
                    <div className="origin-top" data-swings="">
                        <span className="relative z-1 mx-auto -mt-10 -mb-6.5 block h-21 w-2 rounded-full bg-primary-300" />
                        <Card className="relative grid justify-items-center gap-5 rounded-[44px] bg-primary-600 px-6 pt-18 pb-10 text-center text-white before:absolute before:start-1/2 before:top-5.5 before:-ms-4 before:size-8 before:rounded-full before:bg-(--panel-color) desktop:data-[size=default]:rounded-[44px] desktop:data-[size=default]:px-9 desktop:data-[size=default]:pt-18 desktop:data-[size=default]:pb-10">
                            {state === WelcomeState.Available ? (
                                <TagCode code={offer.code} />
                            ) : (
                                <WelcomeNote order={order} state={state} />
                            )}
                        </Card>
                    </div>
                </Enter>
            </Swinging>
        </div>
    );
}
