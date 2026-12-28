'use client';

import { useInView } from 'motion/react';
import { type ReactNode, useEffect, useEffectEvent, useRef } from 'react';

import { runClock } from '~/components/motion/clock';
import { useReducedMotion } from '~/components/motion/reduced';
import { type Point, startSpring } from '~/components/motion/spring';

const START: Point = { x: 150, y: 60 };
const LENS: Point = { x: 156, y: 286 };
const RESTING: Point = { x: 85, y: -95 };
const DRIFT_REACH = 105;
const DRIFT_WAIT = 1300;
const DRIFT_TIME = 2400;
const SECOND = 1000;
const MAGNIFICATION = 1.7;
const SPRING = { damping: 15, stiffness: 60 };
const LEFT_EDGE = -20;
const FARTHEST = { bottom: 60, left: -40, right: 200, top: -200 };
const MOUSE = 'mouse';
const PARTS = [
    ['glass', 1],
    ['image', -MAGNIFICATION],
] as const;

function clamp(value: number, lowest: number, highest: number): number {
    return Math.min(highest, Math.max(lowest, value));
}

export function driftAt(share: number): Point {
    const seconds = (share * DRIFT_TIME) / SECOND;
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

function showLoupe(place: Element, { x, y }: Point): void {
    for (const [name, share] of PARTS) {
        const part = place.querySelector<SVGGElement>(
            `[data-part=${CSS.escape(name)}]`,
        );
        if (part) {
            part.style.translate = `${x * share}px ${y * share}px`;
        }
    }
}

export function MovingLoupe({
    children,
    className,
}: {
    readonly children: ReactNode;
    readonly className?: string;
}) {
    const place = useRef<HTMLDivElement>(null);
    const spring = useRef<ReturnType<typeof startSpring> | null>(null);
    const drift = useRef<Animation | null>(null);
    const isInView = useInView(place);
    const isStill = useReducedMotion();

    const startDrift = useEffectEvent((): void => {
        drift.current?.cancel();
        drift.current =
            place.current &&
            runClock(
                place.current,
                { delay: DRIFT_WAIT, duration: DRIFT_TIME },
                (share) => {
                    if (share > 0) {
                        spring.current?.moveTo(driftAt(share));
                    }
                },
            );
    });

    const follow = useEffectEvent((event: PointerEvent): void => {
        const drawing = place.current?.querySelector('svg');
        const pointer = drawing && placeInDrawing(drawing, event);
        const point = pointer && glassUnder(pointer);
        if (event.pointerType === MOUSE && point) {
            spring.current?.moveTo(point);
            startDrift();
        }
    });

    useEffect(() => {
        const started = startSpring(SPRING, START, (shown) => {
            if (place.current) {
                showLoupe(place.current, shown);
            }
        });
        spring.current = started;

        return () => started.stop();
    }, []);

    useEffect(() => {
        const opening = place.current?.closest('section');
        if (!isInView || isStill || !opening) {
            return;
        }
        const move = (event: PointerEvent): void => follow(event);
        startDrift();
        opening.addEventListener('pointermove', move, { passive: true });
        return () => {
            drift.current?.cancel();
            opening.removeEventListener('pointermove', move);
        };
    }, [isInView, isStill]);

    return (
        <div aria-hidden className={className} ref={place}>
            {children}
        </div>
    );
}
