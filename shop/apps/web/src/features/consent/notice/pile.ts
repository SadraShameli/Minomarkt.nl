import type { Transition } from 'motion/react';

export interface Pose {
    readonly rotate: number;
    readonly x: number;
    readonly y: number;
}

interface Spring {
    readonly damping: number;
    readonly strength: number;
}

export const FLAT: Pose = { rotate: 0, x: 0, y: 0 };

export const BEHIND = [
    { depth: 20, look: 'opacity-55', rotate: -1.7, x: -12, y: -16 },
    { depth: 40, look: 'opacity-80', rotate: -3.4, x: -22, y: -31 },
    { depth: 60, look: 'opacity-100', rotate: -5.1, x: -31, y: -45 },
] as const;

const SMALL_SCREEN = 0.5;
const OPENING: Spring = { damping: 0.52, strength: 9.5 };
const OPENING_WAIT = 0.17;
const OPENING_STEP = 0.055;
const LEAN = { downwards: 0.6, reach: 460, strength: 0.2 };
const SWIPE = { enough: 0.2, most: 24, softness: 90, speed: 450, start: 9 };

export function poseBehind(
    { rotate, x, y }: Pose,
    isSmallScreen: boolean,
): Pose {
    const strength = isSmallScreen ? SMALL_SCREEN : 1;
    return { rotate: rotate * strength, x: x * strength, y: y * strength };
}

export function openingOf(order: number): Transition {
    return {
        damping: 2 * OPENING.damping * OPENING.strength,
        delay: OPENING_WAIT + OPENING_STEP * order,
        stiffness: OPENING.strength ** 2,
        type: 'spring',
    };
}

export function leanTo(
    pointer: Pick<PointerEvent, 'clientX' | 'clientY'>,
    { height, left, top, width }: DOMRect,
): Pick<Pose, 'x' | 'y'> {
    const { downwards, reach, strength } = LEAN;
    const across =
        (pointer.clientX - left - width / 2) / (width / 2 + reach);
    const along = (pointer.clientY - top - height / 2) / (height / 2 + reach);
    return Math.max(Math.abs(across), Math.abs(along)) >= 1
        ? { x: 0, y: 0 }
        : { x: across * strength, y: along * strength * downwards };
}

export function startsSwipe({ x, y }: Pick<Pose, 'x' | 'y'>): boolean {
    return Math.abs(x) >= SWIPE.start && Math.abs(x) >= Math.abs(y);
}

export function followFinger(distance: number): number {
    return (
        Math.sign(distance) *
        SWIPE.most *
        (1 - Math.exp(-Math.abs(distance) / SWIPE.softness))
    );
}

export function isSwiped(
    distance: number,
    speed: number,
    width: number,
): boolean {
    return (
        Math.abs(distance) > width * SWIPE.enough ||
        (Math.abs(speed) > SWIPE.speed &&
            Math.sign(speed) === Math.sign(distance))
    );
}
