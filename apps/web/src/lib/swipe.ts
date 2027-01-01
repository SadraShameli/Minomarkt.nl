interface Swipe {
    readonly offset: { readonly x: number };
    readonly velocity: { readonly x: number };
}

const SWIPE = {
    enoughOfWidth: 0.2,
    fast: 450,
    most: 24,
    softness: 90,
} as const;

const LEAST_SIDEWAYS = 9;

export function isSideways({
    x,
    y,
}: {
    readonly x: number;
    readonly y: number;
}): boolean {
    return Math.abs(x) >= LEAST_SIDEWAYS && Math.abs(x) >= Math.abs(y);
}

export function followFinger(distance: number): number {
    return (
        Math.sign(distance) *
        SWIPE.most *
        (1 - Math.exp(-Math.abs(distance) / SWIPE.softness))
    );
}

export function isSwiped({ offset, velocity }: Swipe, width: number): boolean {
    return (
        Math.abs(offset.x) > width * SWIPE.enoughOfWidth ||
        (Math.abs(velocity.x) > SWIPE.fast &&
            Math.sign(velocity.x) === Math.sign(offset.x))
    );
}
