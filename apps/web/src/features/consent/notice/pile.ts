import type { CSSProperties } from 'react';

export interface Pose {
    readonly rotate: number;
    readonly x: number;
    readonly y: number;
}

interface Spring {
    readonly damping: number;
    readonly strength: number;
}

export const BEHIND = [
    { depth: 20, look: 'opacity-55', rotate: -1.7, x: -12, y: -16 },
    { depth: 40, look: 'opacity-80', rotate: -3.4, x: -22, y: -31 },
    { depth: 60, look: 'opacity-100', rotate: -5.1, x: -31, y: -45 },
] as const;

const SMALL_SCREEN = 0.5;
const OPENING: Spring = { damping: 0.52, strength: 9.5 };
const OPENING_WAIT = 170;
const OPENING_STEP = 55;
const OPENING_TIME = 1600;
const CURVE_POINTS = 64;
const SECOND = 1000;
const LEAN = { downwards: 0.6, reach: 460, strength: 0.2 };
const SWIPE_START = 9;

export function poseBehind(
    { rotate, x, y }: Pose,
    isSmallScreen: boolean,
): Pose {
    const strength = isSmallScreen ? SMALL_SCREEN : 1;
    return { rotate: rotate * strength, x: x * strength, y: y * strength };
}

export function springAt(seconds: number): number {
    const slowing = OPENING.damping * OPENING.strength;
    const swing = OPENING.strength * Math.sqrt(1 - OPENING.damping ** 2);
    return (
        1 -
        Math.exp(-slowing * seconds) *
            (Math.cos(swing * seconds) +
                (slowing / swing) * Math.sin(swing * seconds))
    );
}

const OPENING_CURVE = Array.from({ length: CURVE_POINTS + 1 }, (_, point) =>
    springAt(((point / CURVE_POINTS) * OPENING_TIME) / SECOND).toFixed(3),
).join(', ');

export function openingOf(order: number): CSSProperties {
    return {
        transitionDelay: `${OPENING_WAIT + OPENING_STEP * order}ms`,
        transitionDuration: `${OPENING_TIME}ms`,
        transitionTimingFunction: `linear(${OPENING_CURVE})`,
    };
}

export function leanTo(
    pointer: Pick<PointerEvent, 'clientX' | 'clientY'>,
    { height, left, top, width }: DOMRect,
): Pick<Pose, 'x' | 'y'> {
    const { downwards, reach, strength } = LEAN;
    const across = (pointer.clientX - left - width / 2) / (width / 2 + reach);
    const along = (pointer.clientY - top - height / 2) / (height / 2 + reach);
    return Math.max(Math.abs(across), Math.abs(along)) >= 1
        ? { x: 0, y: 0 }
        : { x: across * strength, y: along * strength * downwards };
}

export function startsSwipe({ x, y }: Pick<Pose, 'x' | 'y'>): boolean {
    return Math.abs(x) >= SWIPE_START && Math.abs(x) >= Math.abs(y);
}
