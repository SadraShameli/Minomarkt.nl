'use client';

import { motion, MotionConfig } from 'motion/react';
import type { ReactNode } from 'react';

import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { Easing } from '~/components/motion/timing';

const GLIDE = { duration: 0.42, ease: Easing.Soft };

const CARD =
    'rounded-[28px] bg-white px-4 pt-[calc(11px+var(--account-room)*0.034)] pb-[calc(11px+var(--account-room)*0.047)] text-primary-950 [--field-height:min(var(--spacing-size-52-60),var(--spacing-size-44-48)+var(--account-room)*0.04)] desktop:rounded-[36px] desktop:px-9 desktop:py-[calc(18px+var(--account-room)*0.047)] desktop:has-data-password-shown:[--account-room:clamp(0px,100svh-710px,300px)] lowest:pt-3.5 lowest:pb-1.5 [&_[data-slot=button]:not([data-variant=plain],[data-slot=input-group-addon]_*)]:h-(--field-height) large-text:[&_[data-slot=button]]:h-auto [@media(max-width:800px)_and_(max-height:740px)]:[&_[data-slot=field-label]]:mb-[3px] [@media(max-width:800px)_and_(max-height:740px)]:[&_[data-slot=field-label]]:text-[15px]';

const [, CARD_BEAT] = beatsOf([EntranceEffect.Title, EntranceEffect.Form]);

export function AuthCard({ children }: { readonly children: ReactNode }) {
    return (
        <MotionConfig reducedMotion="user" transition={GLIDE}>
            <Enter beat={CARD_BEAT} effect={EntranceEffect.Form}>
                <motion.div className={CARD} layout>
                    {children}
                </motion.div>
            </Enter>
        </MotionConfig>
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
        <motion.div className={className} layout="position">
            {children}
        </motion.div>
    );
}
