'use client';

import { motion } from 'motion/react';
import type { ReactNode } from 'react';

import { useReducedMotion } from '~/components/motion/reduced';
import { Easing } from '~/components/motion/timing';
import { cn } from '~/lib/utils';

const FOLDED = { height: 0, opacity: 0 };
const OPEN = { height: 'auto', opacity: 1 };

export function FoldingItem({
    children,
    className,
}: {
    readonly children: ReactNode;
    readonly className?: string;
}) {
    const isStill = useReducedMotion();

    return (
        <motion.li
            animate={OPEN}
            className={cn('overflow-clip', className)}
            exit={FOLDED}
            initial={FOLDED}
            transition={{ duration: isStill ? 0 : 0.42, ease: Easing.Soft }}
        >
            {children}
        </motion.li>
    );
}
