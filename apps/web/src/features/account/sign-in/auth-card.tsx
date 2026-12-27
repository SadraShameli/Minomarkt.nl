'use client';

import { type ReactNode, useRef } from 'react';

import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';

import {
    CARD_BOX_MARK,
    CARD_PART_MARK,
    useCardGlide,
} from './use-card-glide';

const CARD =
    'relative isolate rounded-[28px] px-4 pt-[calc(11px+var(--account-room)*0.034)] pb-[calc(11px+var(--account-room)*0.047)] text-primary-950 [--field-height:min(var(--spacing-size-52-60),var(--spacing-size-44-48)+var(--account-room)*0.04)] desktop:rounded-[36px] desktop:px-9 desktop:py-[calc(18px+var(--account-room)*0.047)] desktop:has-data-password-shown:[--account-room:clamp(0px,100svh-710px,300px)] lowest:pt-3.5 lowest:pb-1.5 [&_[data-slot=button]:not([data-variant=plain],[data-slot=input-group-addon]_*)]:h-(--field-height) large-text:[&_[data-slot=button]]:h-auto [@media(max-width:800px)_and_(max-height:740px)]:[&_[data-slot=field-label]]:mb-[3px] [@media(max-width:800px)_and_(max-height:740px)]:[&_[data-slot=field-label]]:text-[15px]';

const [, CARD_BEAT] = beatsOf([EntranceEffect.Title, EntranceEffect.Form]);

export function AuthCard({ children }: { readonly children: ReactNode }) {
    const card = useRef<HTMLDivElement>(null);
    useCardGlide(card);

    return (
        <Enter beat={CARD_BEAT} effect={EntranceEffect.Form}>
            <div className={CARD} ref={card}>
                <span
                    aria-hidden
                    className="absolute inset-0 -z-1 rounded-[inherit] bg-white"
                    {...{ [CARD_BOX_MARK]: '' }}
                />
                {children}
            </div>
        </Enter>
    );
}

export function CardPart({
    children,
    className,
}: {
    readonly children: ReactNode;
    readonly className?: string;
}) {
    return (
        <div className={className} {...{ [CARD_PART_MARK]: '' }}>
            {children}
        </div>
    );
}
