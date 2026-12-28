export type Random = (from: number, to: number) => number;

export function makeRandom(seed: number): Random {
    let state = seed;
    return (from, to) => {
        state = (state * 48_271) % 2_147_483_647;
        return from + (state % (to - from + 1));
    };
}

export function times<T>(count: number, make: (index: number) => T): T[] {
    return Array.from({ length: count }, (_, index) => make(index));
}
