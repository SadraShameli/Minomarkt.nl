import type { CSSProperties } from 'react';

export const Easing = {
    Soft: [0.16, 1, 0.3, 1],
    Spring: [0.3, 1.5, 0.5, 1],
    Glide: [0.6, 0, 0.2, 1],
    Shutter: [0.7, 0, 0.15, 1],
} as const;

export type Easing = (typeof Easing)[keyof typeof Easing];

export type MotionStyle = CSSProperties & Record<`--${string}`, string>;
