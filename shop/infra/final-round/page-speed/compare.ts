import type {
    Measure,
    PageName,
    PageReadings,
    Reading,
    Session,
    Visit,
} from './shapes.ts';

const COMPUTER_ROOM = 0.25;

const SMALLEST_NOISE = {
    firstByteMs: 25,
    largestPaintMs: 100,
    movedLayout: 0.01,
    pressMs: 16,
} as const satisfies Partial<Record<Measure, number>>;

type SpeedMeasure = keyof typeof SMALLEST_NOISE;

const SPEED_MEASURES = Object.keys(
    SMALLEST_NOISE,
) as readonly SpeedMeasure[];

export const Verdict = {
    Faster: 'sneller',
    Equal: 'gelijk',
    Slower: 'langzamer',
} as const;

export type Verdict = (typeof Verdict)[keyof typeof Verdict];

interface ComparedMeasure {
    readonly measure: SpeedMeasure;
    readonly newShop: number;
    readonly noise: number;
    readonly today: number;
    readonly verdict: Verdict;
}

export interface ComparedPage {
    readonly bytes: { readonly newShop: number; readonly today: number };
    readonly measures: readonly ComparedMeasure[];
    readonly page: PageName;
    readonly verdict: Verdict;
    readonly visit: Visit;
}

export function middleOf(values: readonly number[]): number {
    const middle = values.toSorted((one, other) => one - other)[
        Math.floor(values.length / 2)
    ];
    if (middle === undefined) {
        throw new Error('There is nothing to take the middle of.');
    }
    return middle;
}

export function middleReading(
    readings: readonly Reading[],
    measure: Measure,
): number {
    return middleOf(readings.map((reading) => reading[measure]));
}

export function noiseOf(
    readings: readonly Reading[],
    measure: SpeedMeasure,
): number {
    const middle = middleReading(readings, measure);
    const [, secondFarthest = 0] = readings
        .map((reading) => Math.abs(reading[measure] - middle))
        .toSorted((one, other) => other - one);
    return Math.max(SMALLEST_NOISE[measure], secondFarthest);
}

function verdictOf(difference: number, noise: number): Verdict {
    if (Math.abs(difference) <= noise) {
        return Verdict.Equal;
    }
    return difference > 0 ? Verdict.Slower : Verdict.Faster;
}

function verdictOfPage(measures: readonly ComparedMeasure[]): Verdict {
    const has = (wanted: Verdict) =>
        measures.some(({ verdict }) => verdict === wanted);
    if (has(Verdict.Slower)) {
        return Verdict.Slower;
    }
    return has(Verdict.Faster) ? Verdict.Faster : Verdict.Equal;
}

function comparePage(
    { page, readings: today, visit }: PageReadings,
    newShop: readonly Reading[],
): ComparedPage {
    const measures = SPEED_MEASURES.map((measure) => {
        const noise = noiseOf(today, measure);
        const before = middleReading(today, measure);
        const now = middleReading(newShop, measure);
        return {
            measure,
            newShop: now,
            noise,
            today: before,
            verdict: verdictOf(now - before, noise),
        };
    });
    return {
        bytes: {
            newShop: middleReading(newShop, 'bytes'),
            today: middleReading(today, 'bytes'),
        },
        measures,
        page,
        verdict: verdictOfPage(measures),
        visit,
    };
}

export function comparePages(
    today: Session,
    newShop: Session,
): readonly ComparedPage[] {
    return today.pages.map((before) => {
        const now = newShop.pages.find(
            ({ page, visit }) =>
                page === before.page && visit === before.visit,
        );
        if (now === undefined) {
            throw new Error(`The new shop has no ${before.page}.`);
        }
        return comparePage(before, now.readings);
    });
}

export function isSameSetup(today: Session, newShop: Session): boolean {
    const difference = Math.abs(newShop.computerMs - today.computerMs);
    return (
        today.browser === newShop.browser &&
        difference <= today.computerMs * COMPUTER_ROOM
    );
}
