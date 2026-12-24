export const SLICE_COUNT = 8;

const SLICE_ANGLE = 360 / SLICE_COUNT;

export const ALL_SLICES: readonly number[] = Array.from(
    { length: SLICE_COUNT },
    (_, index) => index,
);

const middleOf = (slice: number): number => (slice + 0.5) * SLICE_ANGLE;

function angleBetween(first: number, second: number): number {
    const difference = Math.abs(first - second);

    return Math.min(difference, 360 - difference);
}

export function sliceMask(slices: readonly number[]): string {
    const stops = ALL_SLICES.map(
        (slice) =>
            `${slices.includes(slice) ? 'black' : 'transparent'} ${String(slice * SLICE_ANGLE)}deg ${String((slice + 1) * SLICE_ANGLE)}deg`,
    );

    return `conic-gradient(${stops.join(',')})`;
}

export function slicePoint(
    slice: number,
    distance: number,
): { left: number; top: number } {
    const angle = (middleOf(slice) * Math.PI) / 180;

    return {
        left: Math.sin(angle) * distance,
        top: -Math.cos(angle) * distance,
    };
}

export function sliceOffset(slice: number, distance: number): string {
    const { left, top } = slicePoint(slice, distance);

    return `${String(left)}px ${String(top)}px`;
}

export function nearestSlice(
    slices: readonly number[],
    area: DOMRect,
    event: MouseEvent,
): number | undefined {
    const right = event.clientX - area.left - area.width / 2;
    const up = area.top + area.height / 2 - event.clientY;
    const angle = ((Math.atan2(right, up) * 180) / Math.PI + 360) % 360;

    return [...slices].sort(
        (first, second) =>
            angleBetween(middleOf(first), angle) -
            angleBetween(middleOf(second), angle),
    )[0];
}
