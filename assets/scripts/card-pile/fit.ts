import type { Room } from './room';

import { type PileShape, type Shift, turnOf } from './pose';
import { PILE, type Turn } from './values';

export interface Lean {
    down: number;
    left: number;
    right: number;
    up: number;
}

export interface Fit {
    above: number;
    lean: Lean;
    shape: PileShape;
}

export interface FrontCard {
    height: number;
    radius: number;
    width: number;
}

interface Outline extends Room {
    depth: number;
}

const CORNER_STEPS = 32;
const WEAKEST = 0.1;
const STEP = 0.05;
const DEGREE = Math.PI / 180;

function rimOf({ height, radius, width }: FrontCard): readonly Shift[] {
    const corner = Math.min(radius, height / 2);

    return Array.from({ length: CORNER_STEPS }, (_, step) => {
        const angle = ((step + 0.5) * 2 * Math.PI) / CORNER_STEPS;

        return {
            x:
                Math.sign(Math.cos(angle)) * (width / 2 - corner) +
                Math.cos(angle) * corner,
            y:
                Math.sign(Math.sin(angle)) * (height / 2 - corner) +
                Math.sin(angle) * corner,
        };
    });
}

function outlineOf(
    turn: Turn,
    rim: readonly Shift[],
    { height, width }: FrontCard,
): Outline {
    const sin = Math.sin(turn.rotateZ * DEGREE);
    const cos = Math.cos(turn.rotateZ * DEGREE);
    const scale = PILE.distance / (PILE.distance - turn.z);
    const outline: Outline = {
        above: -height,
        below: -height,
        depth: -turn.z,
        left: -width,
        right: -width,
    };
    for (const { x, y } of rim) {
        const seenX = (turn.x + x * cos - y * sin) * scale;
        const seenY = (turn.y + x * sin + y * cos) * scale;
        outline.above = Math.max(outline.above, -height / 2 - seenY);
        outline.below = Math.max(outline.below, seenY - height / 2);
        outline.left = Math.max(outline.left, -width / 2 - seenX);
        outline.right = Math.max(outline.right, seenX - width / 2);
    }

    return outline;
}

function shiftInto(
    before: number,
    after: number,
    roomBefore: number,
    roomAfter: number,
): number {
    if (after > roomAfter) {
        return roomAfter - after;
    }

    return Math.min(
        Math.max(0, before - roomBefore),
        Math.max(0, roomAfter - after),
    );
}

export function fitPile(card: FrontCard, room: Room): Fit {
    const free: Room = {
        above: room.above - PILE.edge,
        below: room.below - PILE.edge,
        left: room.left - PILE.edge,
        right: room.right - PILE.edge,
    };
    const rim = rimOf(card);
    const fitAt = (strength: number): Fit | null => {
        const shape = { shifts: [], strength };
        const outlines = PILE.behind.map((_, index) =>
            outlineOf(
                turnOf(
                    {
                        bend: 0,
                        covers: false,
                        fanned: 0,
                        gone: 0,
                        isFront: false,
                        landed: 1,
                        lift: 0,
                        position: index + 1,
                        slid: 0,
                    },
                    shape,
                ),
                rim,
                card,
            ),
        );
        const shifts = outlines.map(({ above, below, left, right }) => ({
            x: shiftInto(left, right, free.left, free.right),
            y: shiftInto(above, below, free.above, free.below),
        }));
        const spare = outlines.map((outline, index) => {
            const { x, y } = shifts[index] ?? { x: 0, y: 0 };

            return {
                above: free.above - outline.above + y,
                below: free.below - outline.below - y,
                depth: outline.depth,
                left: free.left - outline.left + x,
                right: free.right - outline.right - x,
            };
        });
        if (
            strength > WEAKEST &&
            spare.some(({ above, left }) => above < -0.5 || left < -0.5)
        ) {
            return null;
        }
        const leanInto = (side: keyof Room): number =>
            Math.max(
                0,
                Math.min(...spare.map((card) => card[side] / card.depth)),
            );

        return {
            above: Math.max(
                0,
                ...outlines.map(
                    ({ above }, index) => above - (shifts[index]?.y ?? 0),
                ),
            ),
            lean: {
                down: leanInto('below'),
                left: leanInto('left'),
                right: leanInto('right'),
                up: leanInto('above'),
            },
            shape: { ...shape, shifts: [{ x: 0, y: 0 }, ...shifts] },
        };
    };

    let strength = 1;
    let fit = fitAt(strength);
    while (!fit) {
        strength = Math.max(WEAKEST, strength - STEP);
        fit = fitAt(strength);
    }

    return fit;
}
