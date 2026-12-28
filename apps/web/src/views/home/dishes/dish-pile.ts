export interface PilePlace {
    readonly height: number;
    readonly pose: number;
    readonly shown: number;
}

const TOP = 60;
const LAYER = 10;
const FADE_SPEED = 1.9;
const DEEPEST = 2.4;
const REST_OF_ROAD = 0.1;
const SOFT_START = 6;

function smooth(value: number): number {
    const part = Math.min(1, Math.max(0, value));

    return part * part * (3 - 2 * part);
}

export function pilePlace(away: number): PilePlace {
    return {
        height: TOP - Math.round(away * LAYER),
        pose: Math.max(0, away),
        shown:
            away < 0
                ? 1 - smooth(-FADE_SPEED * away)
                : Math.min(1, Math.max(0, DEEPEST - away)),
    };
}

export function playedBackwards(progress: number): number {
    const start = Math.floor(progress) + 1;
    const left = Math.max(REST_OF_ROAD, 1 - start + progress);
    const played = REST_OF_ROAD * (1 / left - left ** SOFT_START);

    return start - played;
}
