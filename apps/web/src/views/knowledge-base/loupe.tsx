'use client';

import {
    animate,
    type AnimationPlaybackControls,
    useInView,
    useMotionValueEvent,
    useSpring,
} from 'motion/react';
import { type ReactNode, useEffect, useEffectEvent, useRef } from 'react';

import { useReducedMotion } from '~/components/motion/reduced';

interface Point {
    readonly x: number;
    readonly y: number;
}

const START: Point = { x: 150, y: 60 };
const LENS: Point = { x: 156, y: 286 };
const RESTING: Point = { x: 85, y: -95 };
const DRIFT_REACH = 105;
const DRIFT_WAIT = 1.3;
const DRIFT_SECONDS = 2.4;
const MAGNIFICATION = 1.7;
const SPRING = { damping: 15, stiffness: 60 };
const LEFT_EDGE = -20;
const FARTHEST = { bottom: 60, left: -40, right: 200, top: -200 };
const MOUSE = 'mouse';

function clamp(value: number, lowest: number, highest: number): number {
    return Math.min(highest, Math.max(lowest, value));
}

export function driftAt(share: number): Point {
    const seconds = share * DRIFT_SECONDS;
    const reach = DRIFT_REACH * (1 - share);
    return {
        x: RESTING.x + Math.cos(seconds * 0.55 + 2.6) * reach,
        y: RESTING.y + Math.sin(seconds * 0.8 + 1) * reach,
    };
}

export function glassUnder({ x, y }: Point): Point | null {
    return x < LEFT_EDGE
        ? null
        : {
              x: clamp(x - LENS.x, FARTHEST.left, FARTHEST.right),
              y: clamp(y - LENS.y, FARTHEST.top, FARTHEST.bottom),
          };
}

function placeInDrawing(
    drawing: SVGSVGElement,
    { clientX, clientY }: PointerEvent,
): Point | null {
    const matrix = drawing.getScreenCTM();
    return matrix === null
        ? null
        : new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
}

export function MovingLoupe({
    children,
    className,
}: {
    readonly children: ReactNode;
    readonly className?: string;
}) {
    const place = useRef<HTMLDivElement>(null);
    const drift = useRef<AnimationPlaybackControls | null>(null);
    const isInView = useInView(place);
    const isStill = useReducedMotion();
    const x = useSpring(START.x, SPRING);
    const y = useSpring(START.y, SPRING);

    const show = (): void => {
        const across = x.get();
        const down = y.get();
        const parts = [
            ['glass', 1],
            ['image', -MAGNIFICATION],
        ] as const;
        for (const [name, share] of parts) {
            const part = place.current?.querySelector<SVGGElement>(
                `[data-part=${CSS.escape(name)}]`,
            );
            if (part) {
                part.style.translate = `${across * share}px ${down * share}px`;
            }
        }
    };
    useMotionValueEvent(x, 'change', show);
    useMotionValueEvent(y, 'change', show);

    const moveTo = (point: Point): void => {
        x.set(point.x);
        y.set(point.y);
    };

    const startDrift = useEffectEvent((): void => {
        drift.current?.stop();
        drift.current = animate(0, 1, {
            delay: DRIFT_WAIT,
            duration: DRIFT_SECONDS,
            ease: 'linear',
            onUpdate: (share) => {
                if (share > 0) {
                    moveTo(driftAt(share));
                }
            },
        });
    });

    const follow = useEffectEvent((event: PointerEvent): void => {
        const drawing = place.current?.querySelector('svg');
        const pointer = drawing && placeInDrawing(drawing, event);
        const point = pointer && glassUnder(pointer);
        if (event.pointerType === MOUSE && point) {
            moveTo(point);
            startDrift();
        }
    });

    useEffect(() => {
        const opening = place.current?.closest('section');
        if (!isInView || isStill || !opening) {
            return;
        }
        const move = (event: PointerEvent): void => follow(event);
        startDrift();
        opening.addEventListener('pointermove', move, { passive: true });
        return () => {
            drift.current?.stop();
            opening.removeEventListener('pointermove', move);
        };
    }, [isInView, isStill]);

    return (
        <div aria-hidden className={className} ref={place}>
            {children}
        </div>
    );
}
