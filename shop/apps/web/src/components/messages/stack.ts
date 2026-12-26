export interface StackPose {
    readonly tint: number;
    readonly turn: number;
    readonly x: number;
    readonly y: number;
}

export const STACK_POSES: readonly StackPose[] = [
    { tint: 0, turn: 0, x: 0, y: 0 },
    { tint: 0.55, turn: -1.7, x: -12, y: -16 },
    { tint: 0.8, turn: -3.4, x: -22, y: -31 },
    { tint: 1, turn: -5.1, x: -31, y: -45 },
];

export const OPEN_STACK_GAP = 10;
