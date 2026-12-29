export interface PilePlace {
    readonly height: number;
    readonly pose: number;
    readonly shown: number;
}

const TOP = 60;
const LAYER = 10;
const FADE_SPEED = 1.9;
const DEEPEST = 2.4;

function smooth(value: number): number {
    const part = Math.min(1, Math.max(0, value));

    return part * part * (3 - 2 * part);
}

function shownOf(away: number, isBack: boolean): number {
    if (away >= 0) {
        return Math.min(1, Math.max(0, DEEPEST - away));
    }
    return isBack
        ? smooth(FADE_SPEED * (1 + away))
        : 1 - smooth(-FADE_SPEED * away);
}

export function pilePlace(away: number, isBack: boolean): PilePlace {
    return {
        height: TOP - Math.round(away * LAYER),
        pose: Math.max(0, away),
        shown: shownOf(away, isBack),
    };
}
