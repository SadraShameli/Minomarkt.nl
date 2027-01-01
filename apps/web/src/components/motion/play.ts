import { Easing } from './timing';

interface Timing {
    readonly delay?: number;
    readonly duration: number;
    readonly easing?: Easing;
    readonly fill?: FillMode;
}

export function play(
    element: Element,
    keyframes: Keyframe[],
    { easing = Easing.Soft, ...timing }: Timing,
): Animation {
    return element.animate(keyframes, {
        easing: `cubic-bezier(${easing.join(', ')})`,
        fill: 'backwards',
        ...timing,
    });
}
