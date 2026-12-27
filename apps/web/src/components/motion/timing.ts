import type { CSSProperties } from 'react';

export const Easing = {
    Soft: [0.16, 1, 0.3, 1],
    Spring: [0.3, 1.5, 0.5, 1],
    Glide: [0.6, 0, 0.2, 1],
    Shutter: [0.7, 0, 0.15, 1],
} as const;

export type Easing = (typeof Easing)[keyof typeof Easing];

export type MotionStyle = CSSProperties & Record<`--${string}`, string>;

export const LONGEST_WAIT = 1400;

export interface Turn {
    readonly isImmediate: boolean;
    readonly step: number;
}

export function waitsOf(turns: readonly Turn[], firstWait: number): number[] {
    let next = Math.min(Math.max(0, firstWait), LONGEST_WAIT);

    return turns.map(({ isImmediate, step }) => {
        const wait = isImmediate ? 0 : next;
        next = Math.min(next + step, LONGEST_WAIT);

        return wait;
    });
}
