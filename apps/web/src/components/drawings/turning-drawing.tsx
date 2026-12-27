'use client';

import { type ReactNode, useEffect, useRef } from 'react';

import { useReducedMotion } from '~/components/motion/reduced';
import { followPage, onNextFrame } from '~/lib/follow-page';
import { cn } from '~/lib/utils';

const TURN = 50;

const SHADOW = 'drop-shadow-[0_22px_20px] drop-shadow-primary-950/34';

const BESIDE = [
    '[--beside-size:min(54vw,780px,100svh-176px,100vw-2*var(--spacing-gutter)-var(--beside-column)-40px)]',
    'absolute top-[calc((100svh+82px-var(--beside-size))/2)] right-gutter hidden w-(--beside-size)',
    'desktop:block desktop:portrait:top-[118px]',
];

function followScroll(drawing: HTMLElement): () => void {
    const turn = (): void => {
        const { clientHeight, scrollHeight } = document.documentElement;
        const length = scrollHeight - clientHeight;
        const share = length > 0 ? window.scrollY / length : 1;
        drawing.style.rotate = `${TURN * Math.min(1, Math.max(0, share))}deg`;
    };
    const turning = onNextFrame(turn);
    const stopFollowing = followPage({
        hear: turning.plan,
        hearsInside: false,
        moves: ['resize', 'scroll'],
        seesLength: true,
    });
    turn();

    return () => {
        stopFollowing();
        turning.cancel();
        drawing.style.removeProperty('rotate');
    };
}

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
    const drawing = useRef<HTMLDivElement>(null);

    useEffect(
        () =>
            drawing.current && !isStill
                ? followScroll(drawing.current)
                : undefined,
        [isStill],
    );

    return (
        <div aria-hidden className={cn(SHADOW, isBeside && BESIDE, className)}>
            <div className="[&_svg]:h-auto [&_svg]:w-full" ref={drawing}>
                {children}
            </div>
        </div>
    );
}
