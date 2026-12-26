'use client';

import { cn } from '~/lib/utils';
import { motion, useScroll, useTransform } from 'motion/react';
import type { ReactNode } from 'react';

import { useReducedMotion } from '~/components/motion/reduced';

const TURN = 50;

const SHADOW = 'drop-shadow-[0_22px_20px] drop-shadow-primary-950/34';

const BESIDE = [
    '[--beside-size:min(54vw,780px,100svh-176px,100vw-2*var(--spacing-gutter)-var(--beside-column)-40px)]',
    'absolute top-[calc((100svh+82px-var(--beside-size))/2)] right-gutter hidden w-(--beside-size)',
    'desktop:block desktop:portrait:top-[118px]',
];

interface TurningDrawingProps {
    readonly children: ReactNode;
    readonly className?: string;
    readonly isBeside?: boolean;
}

export function TurningDrawing({
    children,
    className,
    isBeside = false,
}: TurningDrawingProps) {
    const isStill = useReducedMotion();
    const { scrollYProgress } = useScroll();
    const rotate = useTransform(scrollYProgress, [0, 1], [0, TURN]);

    return (
        <div aria-hidden className={cn(SHADOW, isBeside && BESIDE, className)}>
            <motion.div
                className="[&_svg]:h-auto [&_svg]:w-full"
                style={{ rotate: isStill ? 0 : rotate }}
            >
                {children}
            </motion.div>
        </div>
    );
}
