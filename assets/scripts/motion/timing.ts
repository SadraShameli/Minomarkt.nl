export enum Easing {
    Soft = 'cubic-bezier(0.16, 1, 0.3, 1)',
    Spring = 'cubic-bezier(0.3, 1.5, 0.5, 1)',
    Fall = 'cubic-bezier(0.5, 0, 0.8, 0.5)',
    Glide = 'cubic-bezier(0.6, 0, 0.2, 1)',
    Shutter = 'cubic-bezier(0.7, 0, 0.15, 1)',
}

export interface Timing {
    delay?: number;
    direction?: PlaybackDirection;
    duration?: number;
    easing?: string;
    fill?: FillMode;
    iterations?: number;
    pseudoElement?: string;
}

const DEFAULT_DURATION = 600;

export function play(
    element: Element,
    keyframes: readonly Keyframe[],
    timing: Timing = {},
): Animation {
    return element.animate(
        keyframes.length === 1 ? [...keyframes, {}] : [...keyframes],
        {
            duration: DEFAULT_DURATION,
            easing: Easing.Soft,
            fill: 'backwards',
            ...timing,
        },
    );
}

export function isLoop(animation: Animation): boolean {
    return animation.effect?.getTiming().iterations === Infinity;
}

export function whenEnded(animation: Animation, done: () => void): void {
    animation.finished.then(done, done);
}
