import { easeBoth, glide, slowDown, spring } from './timing';

export interface Turn {
    rotateZ: number;
    x: number;
    y: number;
    z: number;
}

export interface Fade {
    from: number;
    over: number;
}

export const FLAT: Turn = {
    rotateZ: 0,
    x: 0,
    y: 0,
    z: 0,
};

const behind: readonly Turn[] = [
    { rotateZ: -1.7, x: -12, y: -16, z: -20 },
    { rotateZ: -3.4, x: -22, y: -31, z: -40 },
    { rotateZ: -5.1, x: -31, y: -45, z: -60 },
];

export const PILE = {
    behind,
    covering: { sheet: 0.5, words: { from: 0.5, over: 0.5 } },
    distance: 1300,
    edge: 7,
    fan: { gap: 10, sway: 8, turn: 8 },
    folded: { below: 14, showsAt: 0.12 },
    frame: 24,
    lean: { downwards: 0.6, reach: 460, strength: 0.2 },
    leaving: {
        ahead: 4,
        sheet: { from: 0.4, over: 0.6 },
        slide: 18,
        words: { from: 0, over: 0.45 },
    },
    shade: 0.06,
    swipe: { enough: 0.2, most: 24, softness: 90, speed: 0.45, start: 9 },
    tints: [0, 0.55, 0.8, 1],
    words: { from: 0.1, over: 0.6 },
} as const;

export const PACE = {
    appear: glide(260, slowDown),
    come: spring(17, 0.72),
    fan: spring(12, 0.66),
    leave: glide(240, easeBoth),
    open: spring(9.5, 0.52),
} as const;

export const DELAY = {
    fanNext: 28,
    follow: 90,
    open: 170,
    openNext: 55,
} as const;

export const WORDS = {
    away: { duration: 120, easing: 'ease-in-out' },
    awayBy: 18,
    from: 22,
    into: {
        delay: 126,
        duration: 174,
        easing: 'cubic-bezier(0.33, 1, 0.68, 1)',
    },
} as const;

export const CLOSE = {
    below: 6,
    timing: { duration: 250, easing: 'ease-in-out', fill: 'forwards' },
} as const;

export const GROW = {
    duration: 260,
    easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
} as const;
