'use client';

import { cn } from '~/lib/utils';
import { type ReactNode, useCallback, useRef } from 'react';

import { type EntranceMoment, usePlayOnEnter } from '~/components/motion/enter';
import { useMouseArrival } from '~/components/motion/pointer';

import { type MovementName, MOVEMENTS } from './motions';

const AREA = '[data-drawing-area]';
const HOLD = 'enter-hold';
const HELD_ON_OPENING =
    '[@media(scripting:enabled)]:motion-safe:in-data-[entered=opening]:not-data-played:[&>svg]:animate-enter-hold';

function isHeld(drawing: SVGSVGElement): boolean {
    return drawing
        .getAnimations()
        .some(
            (animation) =>
                animation instanceof CSSAnimation &&
                animation.animationName === HOLD,
        );
}

function unfinishedMotions(drawing: SVGSVGElement): Animation[] {
    return drawing
        .getAnimations({ subtree: true })
        .filter(
            ({ effect, playState, timeline }) =>
                timeline === document.timeline &&
                playState !== 'finished' &&
                effect?.getTiming().iterations !== Infinity,
        );
}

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
    const { enter, hover } = MOVEMENTS[movement];

    const findArea = useCallback((element: HTMLSpanElement | null) => {
        place.current = element;
        area.current = element?.closest(AREA) ?? element;
    }, []);

    const play = async (): Promise<void> => {
        const drawing = place.current?.querySelector('svg');
        if (!drawing || !hover || isPlaying.current) {
            return;
        }

        isPlaying.current = true;
        await Promise.allSettled(
            unfinishedMotions(drawing).map(({ finished }) => finished),
        );
        if (area.current?.matches(':hover')) {
            await Promise.allSettled(
                hover(drawing).map(({ finished }) => finished),
            );
        }
        isPlaying.current = false;
    };

    usePlayOnEnter(
        ({ drawingWait, isOpening }: EntranceMoment): readonly Animation[] => {
            const drawing = place.current?.querySelector('svg');
            if (!place.current || !drawing || !enter) {
                return [];
            }
            const isLate = isOpening && !isHeld(drawing);
            place.current.dataset.played = '';

            return isLate ? [] : enter(drawing, drawingWait, isRepeating);
        },
    );

    useMouseArrival(area, () => {
        void play();
    });

    return (
        <span
            className={cn(
                'block [&>svg]:overflow-visible',
                enter && HELD_ON_OPENING,
                className,
            )}
            data-movement={movement}
            data-repeating={isRepeating || undefined}
            ref={findArea}
        >
            {children}
        </span>
    );
}
