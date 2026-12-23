import { type Fade, FLAT, PILE, type Turn } from './values';

export interface CardState {
    bend: number;
    covers: boolean;
    fanned: number;
    gone: number;
    isFront: boolean;
    landed: number;
    lift: number;
    position: number;
    slid: number;
}

export interface Shift {
    x: number;
    y: number;
}

export interface PileShape {
    shifts: readonly Shift[];
    strength: number;
}

export interface CardLook {
    content: number;
    shade: number;
    tint: number;
    transform: string;
    visible: number;
}

const DEEPEST = PILE.behind.length;
const POSES: readonly Turn[] = [FLAT, ...PILE.behind];
const PARTS = Object.keys(FLAT) as (keyof Turn)[];
const NO_SHIFT: Shift = { x: 0, y: 0 };

function clamp(value: number, low = 0, high = 1): number {
    return Math.min(high, Math.max(low, value));
}

function mix(from: number, to: number, part: number): number {
    return from + (to - from) * part;
}

function arc(part: number): number {
    return Math.sin(Math.PI * clamp(part));
}

function soft(part: number): number {
    const share = clamp(part);

    return share * share * (3 - 2 * share);
}

function fade(part: number, { from, over }: Fade): number {
    return 1 - soft((part - from) / over);
}

function round(value: number): number {
    return Math.round(value * 100) / 100;
}

function between<T>(
    list: readonly T[],
    position: number,
    join: (from: T, to: T, part: number) => T,
    fallback: T,
): T {
    const place = clamp(position, 0, list.length - 1);
    const index = Math.floor(place);
    const from = list[index] ?? fallback;

    return join(from, list[index + 1] ?? from, place - index);
}

function mixTurns(from: Turn, to: Turn, part: number): Turn {
    const turn = { ...FLAT };
    for (const name of PARTS) {
        turn[name] = mix(from[name], to[name], part);
    }

    return turn;
}

function mixShifts(from: Shift, to: Shift, part: number): Shift {
    return { x: mix(from.x, to.x, part), y: mix(from.y, to.y, part) };
}

function behindAt(position: number, strength: number): Turn {
    const turn = between(POSES, position, mixTurns, FLAT);
    for (const name of PARTS) {
        turn[name] *= name === 'z' ? 1 : strength;
    }

    return turn;
}

export function turnOf(state: CardState, shape: PileShape): Turn {
    const { bend, fanned, gone, isFront, landed, lift, position, slid } = state;
    const place = clamp(position, 0, DEEPEST);
    const shift = between(shape.shifts, place, mixShifts, NO_SHIFT);
    let turn = behindAt(place, shape.strength);
    turn.x += shift.x;
    turn.y += shift.y;

    if (fanned !== 0) {
        turn = mixTurns(turn, { ...FLAT, y: -lift }, fanned);
        if (!isFront) {
            turn.x -= PILE.fan.sway * bend * clamp(fanned);
            turn.rotateZ -= PILE.fan.turn * arc(fanned);
        }
    }
    if (landed !== 1) {
        turn = { ...mixTurns(FLAT, turn, landed), z: turn.z };
        turn.y += PILE.folded.below * (1 - landed) * (1 - clamp(place));
    }
    if (gone > 0) {
        turn.z += PILE.leaving.ahead;
    }
    turn.x += slid;

    return turn;
}

function landedPart({ covers, landed }: CardState, place: number): number {
    const front = covers ? PILE.covering.sheet : 1;

    return clamp(landed / mix(front, PILE.folded.showsAt, clamp(place)));
}

export function lookOf(state: CardState, shape: PileShape): CardLook {
    const { covers, fanned, gone, landed, position } = state;
    const turn = turnOf(state, shape);
    const place = clamp(position, 0, DEEPEST);
    const depth = place * (1 - clamp(fanned));
    const inPile = 1 - soft(position - DEEPEST);
    const words = covers ? 1 - fade(landed, PILE.covering.words) : 1;

    return {
        content: round(
            fade(depth, PILE.words) * words * fade(gone, PILE.leaving.words),
        ),
        shade: round(PILE.shade * depth),
        tint: round(between<number>(PILE.tints, depth, mix, 0)),
        transform: `translate3d(${round(turn.x)}px, ${round(turn.y)}px, ${round(turn.z)}px) rotate(${round(turn.rotateZ)}deg)`,
        visible: round(
            clamp(mix(inPile, 1, clamp(fanned * 4))) *
                landedPart(state, place) *
                fade(gone, PILE.leaving.sheet),
        ),
    };
}
