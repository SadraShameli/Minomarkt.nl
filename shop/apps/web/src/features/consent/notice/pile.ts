import type { Transition } from 'motion/react';

import { STACK_POSES } from '~/components/messages/stack';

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

const LOOKS = ['opacity-55', 'opacity-80', 'opacity-100'] as const;
const DEPTH_STEP = 20;

export const BEHIND = LOOKS.map((look, order) => {
    const { turn, x, y } = STACK_POSES[order + 1] ?? { turn: 0, x: 0, y: 0 };
    return { depth: DEPTH_STEP * (order + 1), look, rotate: turn, x, y };
});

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
