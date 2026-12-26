import type { AnimationPlaybackControls } from 'motion/react';

export interface Movement {
    readonly enter?: (
        drawing: SVGSVGElement,
        delay: number,
        isRepeating: boolean,
    ) => readonly AnimationPlaybackControls[];
    readonly hover?: (
        drawing: SVGSVGElement,
    ) => readonly AnimationPlaybackControls[];
    readonly parts: readonly string[];
}
