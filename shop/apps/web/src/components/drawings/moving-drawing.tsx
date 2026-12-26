'use client';

import { type ReactNode, useCallback, useRef } from 'react';

import { useMouseArrival } from '~/components/motion/pointer';

import { type MovementName, MOVEMENTS } from './motions';

const AREA = '[data-drawing-area]';

interface MovingDrawingProps {
    readonly children: ReactNode;
    readonly className?: string;
    readonly isRepeating?: boolean;
    readonly movement: MovementName;
}

export function MovingDrawing({
    children,
    className,
    isRepeating = false,
    movement,
}: MovingDrawingProps) {
    const area = useRef<Element | null>(null);
    const place = useRef<HTMLSpanElement | null>(null);
    const isPlaying = useRef(false);

    const findArea = useCallback((element: HTMLSpanElement | null) => {
        place.current = element;
        area.current = element?.closest(AREA) ?? element;
    }, []);

    const play = async (): Promise<void> => {
        const drawing = place.current?.querySelector('svg');
        const { hover } = MOVEMENTS[movement];
        if (!drawing || !hover || isPlaying.current) {
            return;
        }

        isPlaying.current = true;
        await Promise.allSettled(
            drawing
                .getAnimations({ subtree: true })
                .map(({ finished }) => finished),
        );
        if (area.current?.matches(':hover')) {
            await Promise.allSettled(
                hover(drawing).map(({ finished }) => finished),
            );
        }
        isPlaying.current = false;
    };

    useMouseArrival(area, () => {
        void play();
    });

    return (
        <span
            className={className}
            data-movement={movement}
            data-repeating={isRepeating || undefined}
            ref={findArea}
        >
            {children}
        </span>
    );
}
