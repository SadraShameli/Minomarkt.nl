import { readFileSync } from 'node:fs';
import path from 'node:path';

import { SOURCE_FOLDER } from '@minomarkt/web/tests/folders';
import { describe, expect, it } from 'vitest';

import {
    SCREEN_FORMATS,
    type ScreenFormat,
} from '~/features/menu-designs/format/screen-format';

const MILLIMETRES_PER_INCH = 25.4;
const PIXELS_PER_INCH = 96;

const STYLES = readFileSync(
    path.join(SOURCE_FOLDER, 'features/menu-designs/designs.css'),
    'utf8',
);

function toPixels(millimetres: number): number {
    return Math.round((millimetres / MILLIMETRES_PER_INCH) * PIXELS_PER_INCH);
}

const FORMATS: readonly ScreenFormat[] = Object.values(SCREEN_FORMATS);

describe('the formats of a menu design', () => {
    it.each(FORMATS.filter(({ page }) => page !== null))(
        '$key is as large as its paper, also in the styles',
        ({ heightPx, key, page, widthPx }) => {
            const { heightMm = 0, widthMm = 0 } = page ?? {};
            expect([widthPx, heightPx]).toEqual([
                toPixels(widthMm),
                toPixels(heightMm),
            ]);
            expect(STYLES).toMatch(
                new RegExp(
                    `@page ${key} \\{[^}]*size: ${widthMm}mm ${heightMm}mm;`,
                ),
            );
        },
    );

    it('has no paper for the television', () => {
        expect(SCREEN_FORMATS.tv.page).toBeNull();
        expect(STYLES).not.toContain('@page tv');
    });
});
