export const SLICE_COUNT = 8;

const SLICE_ANGLE = 360 / SLICE_COUNT;

export const ALL_SLICES: readonly number[] = Array.from(
    { length: SLICE_COUNT },
    (_, slice) => slice,
);

export interface Point {
    readonly x: number;
    readonly y: number;
}

interface Area {
    readonly height: number;
    readonly left: number;
    readonly top: number;
    readonly width: number;
}

function middleOf(slice: number): number {
    return (slice + 0.5) * SLICE_ANGLE;
}

function angleBetween(first: number, second: number): number {
    const difference = Math.abs(first - second);
    return Math.min(difference, 360 - difference);
}

export function sliceMask(slices: readonly number[]): string {
    const stops = ALL_SLICES.map(
        (slice) =>
            `${slices.includes(slice) ? 'black' : 'transparent'} ${slice * SLICE_ANGLE}deg ${(slice + 1) * SLICE_ANGLE}deg`,
    );
    return `conic-gradient(${stops.join(',')})`;
}

export function slicePoint(slice: number, distance: number): Point {
    const angle = (middleOf(slice) * Math.PI) / 180;
    return { x: Math.sin(angle) * distance, y: -Math.cos(angle) * distance };
}

export function sliceShift(slice: number, share: number): string {
    const { x, y } = slicePoint(slice, share * 100);
    return `${x.toFixed(2)}% ${y.toFixed(2)}%`;
}

export function nearestSlice(
    slices: readonly number[],
    { height, left, top, width }: Area,
    { x, y }: Point,
): number | null {
    const right = x - left - width / 2;
    const up = top + height / 2 - y;
    const angle = ((Math.atan2(right, up) * 180) / Math.PI + 360) % 360;
    const [nearest] = slices.toSorted(
        (first, second) =>
            angleBetween(middleOf(first), angle) -
            angleBetween(middleOf(second), angle),
    );
    return nearest ?? null;
}

export function slicesLeftText(count: number, dish: string): string {
    return `Nog ${count} ${count === 1 ? 'punt' : 'punten'} ${dish}`;
}
