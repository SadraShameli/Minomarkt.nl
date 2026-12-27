'use client';

import { motion } from 'motion/react';
import type { ComponentProps, ReactNode } from 'react';

import { useReducedMotion } from '~/components/motion/reduced';
import { Easing } from '~/components/motion/timing';
import { cn } from '~/lib/utils';

const FOLDED = { height: 0, opacity: 0, overflow: 'clip' };
const OPEN = {
    height: 'auto',
    opacity: 1,
    transitionEnd: { overflow: 'visible' },
};

export function FoldingItem({
    as = 'li',
    children,
    className,
}: {
    readonly as?: 'div' | 'li';
    readonly children: ReactNode;
    readonly className?: string;
}) {
    const isStill = useReducedMotion();
    const Moving = motion[as];

    return (
        <Moving
            animate={OPEN}
            className={cn('flow-root', className)}
            exit={FOLDED}
            initial={FOLDED}
            transition={{ duration: isStill ? 0 : 0.42, ease: Easing.Soft }}
        >
            {children}
        </Moving>
    );
}

export function FoldingRow(
    props: Omit<ComponentProps<typeof FoldingItem>, 'as'>,
) {
    return <FoldingItem as="div" {...props} />;
}
