export interface PilePlace {
    readonly height: number;
    readonly pose: number;
    readonly shown: number;
}

const TOP = 60;
const LAYER = 10;
const FADE_SPEED = 1.9;
const FADED_AT = 0.55;
const DEEPEST = 2.4;

function smooth(value: number): number {
    const part = Math.min(1, Math.max(0, value));

    return part * part * (3 - 2 * part);
}

function fadingAway(part: number): PilePlace {
    return { height: TOP, pose: 0, shown: 1 - smooth(FADE_SPEED * part) };
}

function below(away: number): PilePlace {
    return {
        height: TOP - LAYER - Math.round(away * LAYER),
        pose: away,
        shown: Math.min(1, Math.max(0, DEEPEST - away)),
    };
}

export function pilePlace(away: number, isBack: boolean): PilePlace {
    if (!isBack) {
        return away < 0 ? fadingAway(-away) : below(away);
    }
    if (away <= -1) {
        return { height: 0, pose: 1, shown: 0 };
    }
    if (away < 0) {
        return { height: TOP - 1, pose: -away, shown: 1 };
    }
    if (away < FADED_AT) {
        return fadingAway(away);
    }

    return away < 1
        ? {
              ...below(away),
              shown: smooth((away - FADED_AT) / (1 - FADED_AT)),
          }
        : below(away);
}
