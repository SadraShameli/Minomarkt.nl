import type { MotionStyle } from './timing';

export const RevealMovement = {
    Aperture: 'aperture',
    Climb: 'climb',
    Deal: 'deal',
    Dock: 'dock',
    Iris: 'iris',
    Lift: 'lift',
    Pop: 'pop',
    Rise: 'rise',
    Stretch: 'stretch',
    Title: 'title',
    Today: 'today',
    Twirl: 'twirl',
    Unroll: 'unroll',
    Word: 'word',
} as const;

export type RevealMovement =
    (typeof RevealMovement)[keyof typeof RevealMovement];

export const PHOTO_PACE =
    '[--photo-ease:var(--ease-soft)] [--photo-step:50ms] [--photo-time:600ms] desktop:[--photo-ease:var(--ease-shutter)] desktop:[--photo-step:110ms] desktop:[--photo-time:950ms]';

export const MARK_POPS = 'in-entering:animate-enter-mark';

export const LINE_DRAWS =
    'origin-left in-unrevealed:scale-x-0 in-revealing:animate-draw-line';

export function photoOrder(order: number): MotionStyle {
    return { '--photo-order': String(order) };
}
