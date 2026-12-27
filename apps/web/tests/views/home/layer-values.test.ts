import { describe, expect, it } from 'vitest';

import {
    COMPUTER_SHAPE,
    currentLayer,
    isPartRevealed,
    type LayerBox,
    layerLooks,
    PHONE_SHAPE,
    placeForFocus,
} from '~/views/home/layer-values';

const FULL = 900;
const SCREENS = [
    ['a computer', COMPUTER_SHAPE, 900, { cut: 30, halfway: 30 }],
    ['a phone', PHONE_SHAPE, 844, { cut: 76, halfway: 117 }],
] as const;

function stackAt(firstBottom: number): LayerBox[] {
    const isLifting = firstBottom < FULL;

    return [
        {
            bottom: firstBottom,
            height: FULL,
            panelTop: firstBottom - FULL,
            top: firstBottom - FULL,
        },
        {
            bottom: FULL,
            height: FULL,
            panelTop: isLifting ? 0 : 1,
            top: isLifting ? 0 : 2000,
        },
        { bottom: 3000, height: FULL, panelTop: 2100, top: 2100 },
    ];
}

describe.each(SCREENS)('on %s', (_, shape, viewport, expected) => {
    const looksAt = (firstBottom: number) =>
        layerLooks({
            boxes: stackAt(firstBottom),
            full: FULL,
            shape,
            viewport,
        });

    it('shows only the first layer at the start, with its corners', () => {
        const [first, second] = looksAt(FULL);
        expect(first).toEqual({
            corner: shape.corner,
            cut: expected.cut,
            opacity: 1,
        });
        expect(second?.opacity).toBe(0);
    });

    it('fades the next layer in behind it over 110 pixels', () => {
        const [, second] = looksAt(viewport - 4 - 55);
        expect(second?.opacity).toBeCloseTo(0.5);
    });

    it('shows the next layer behind it halfway', () => {
        const [first, second] = looksAt(450);
        expect(first?.cut).toBe(expected.halfway);
        expect(second).toMatchObject({ corner: 0, cut: 0, opacity: 1 });
    });

    it('gives the next layer its corners once the first is away', () => {
        const [, second] = looksAt(0);
        expect(second).toMatchObject({ corner: shape.corner, opacity: 1 });
    });

    it('never lifts the last layer', () => {
        expect(looksAt(0).at(-1)).toMatchObject({ corner: 0, cut: 0 });
    });
});

it('goes on to the next layer when less than a third is left', () => {
    expect(currentLayer({ boxes: stackAt(271), viewport: 900 })).toBe(0);
    expect(currentLayer({ boxes: stackAt(270), viewport: 900 })).toBe(1);
});

describe('a part of a layer', () => {
    const part = { edge: 0, height: 40, isLate: false, viewport: 900 };

    it.each([
        ['half in view', { top: 879 }, true],
        ['less than half in view', { top: 885 }, null],
        ['below the screen', { top: 901 }, false],
        ['behind the layer above', { edge: 600, top: 500 }, false],
        ['above the screen, scrolled past', { top: -50 }, true],
        [
            'late, with much of the layer above',
            { edge: 200, isLate: true, top: 400 },
            null,
        ],
        [
            'late, with little of the layer above',
            { edge: 170, isLate: true, top: 400 },
            true,
        ],
    ])('that is %s', (_, place, isRevealed) => {
        expect(isPartRevealed({ ...part, ...place })).toBe(isRevealed);
    });
});

describe('the focus in a layer', () => {
    const layer = {
        free: { bottom: 800, top: 100 },
        origin: 0,
        release: 3000,
        resting: 2500,
    };

    it('brings a layer that still lies behind to its place', () => {
        const target = { bottom: 400, top: 350 };
        expect(placeForFocus({ ...layer, scrolled: 1800, target })).toBe(2500);
    });

    it('stays where the part can be seen', () => {
        const target = { bottom: 400, top: 350 };
        expect(placeForFocus({ ...layer, scrolled: 2700, target })).toBe(2700);
    });

    it('goes on to a part below the screen of a tall layer', () => {
        const target = { bottom: 1100, top: 1050 };
        expect(placeForFocus({ ...layer, scrolled: 2600, target })).toBe(3300);
    });
});
