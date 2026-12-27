const SMALLEST = 0.4;
const STEPS = 8;

export interface FitTarget {
    readonly overflows: () => boolean;
    readonly setScale: (scale: number) => void;
}

export function fitEach(targets: readonly FitTarget[]): void {
    for (const { setScale } of targets) {
        setScale(1);
    }
    let ranges = targets
        .filter(({ overflows }) => overflows())
        .map((target) => ({ fits: SMALLEST, target, tooLarge: 1 }));

    for (let step = 0; step < STEPS; step += 1) {
        const tried = ranges.map((range) => ({
            ...range,
            middle: (range.fits + range.tooLarge) / 2,
        }));
        for (const { middle, target } of tried) {
            target.setScale(middle);
        }
        ranges = tried.map(({ fits, middle, target, tooLarge }) =>
            target.overflows()
                ? { fits, target, tooLarge: middle }
                : { fits: middle, target, tooLarge },
        );
    }
    for (const { fits, target } of ranges) {
        target.setScale(fits);
    }
}
