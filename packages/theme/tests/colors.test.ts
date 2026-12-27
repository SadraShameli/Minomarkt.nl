import { describe, expect, it } from 'vitest';

import { type ColorName, COLORS, colorsAsTheme } from '../src/colors.ts';

const RED_HUES = 5;
const LEAST_SATURATION = 0.15;

function channels(color: ColorName): readonly [number, number, number] {
    const value = Number.parseInt(COLORS[color].slice(1), 16);
    return [
        ((value >> 16) & 255) / 255,
        ((value >> 8) & 255) / 255,
        (value & 255) / 255,
    ];
}

function luminance(color: ColorName): number {
    const [red, green, blue] = channels(color).map((channel) =>
        channel <= 0.04045
            ? channel / 12.92
            : ((channel + 0.055) / 1.055) ** 2.4,
    ) as [number, number, number];
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(one: ColorName, other: ColorName): number {
    const light = Math.max(luminance(one), luminance(other));
    const dark = Math.min(luminance(one), luminance(other));
    return (light + 0.05) / (dark + 0.05);
}

function isRed(color: ColorName): boolean {
    const [red, green, blue] = channels(color);
    const most = Math.max(red, green, blue);
    const spread = most - Math.min(red, green, blue);
    if (most !== red || spread / most < LEAST_SATURATION) {
        return false;
    }
    return Math.abs(((green - blue) / spread) * 60) <= RED_HUES;
}

describe('the colours', () => {
    it('stand in colors.css as in colors.ts', async () => {
        const file = Bun.file(new URL('../src/colors.css', import.meta.url));
        expect(await file.text()).toBe(colorsAsTheme());
    });

    it('have no red', () => {
        const names = Object.keys(COLORS) as ColorName[];
        expect(names.filter(isRed)).toEqual([]);
    });

    it.each([
        ['white', 'primary-700', 6.15],
        ['white', 'primary-800', 8.17],
        ['white', 'primary-950', 16.03],
        ['primary-950', 'primary-200', 11.11],
        ['primary-900', 'primary-100', 8.59],
        ['primary-900', 'primary-200', 7.02],
        ['primary-800', 'primary-200', 5.66],
        ['primary-700', 'primary-50', 5.73],
        ['primary-700', 'primary-100', 5.22],
        ['primary-300', 'primary-950', 8.4],
        ['primary-950', 'primary-400', 5.95],
        ['primary-700', 'primary-200', 4.26],
        ['primary-600', 'white', 4.42],
        ['primary-400', 'white', 2.69],
    ] as const)('give %s on %s a contrast of %d', (ink, ground, measured) => {
        expect(contrast(ink, ground)).toBeCloseTo(measured, 1);
    });
});
