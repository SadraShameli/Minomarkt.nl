import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { DrawingName, DRAWINGS } from '~/components/drawings';

const NARROWEST_SCREEN = 320;

describe('the drawings', () => {
    it.each(Object.values(DrawingName))('has a picture for %s', (name) => {
        const markup = renderToStaticMarkup(DRAWINGS[name].picture);

        expect(markup).toMatch(/^<svg aria-hidden="true".+<\/svg>$/s);
    });

    it.each(Object.values(DrawingName))(
        'keep %s inside the smallest screen before its style is there',
        (name) => {
            const markup = renderToStaticMarkup(DRAWINGS[name].picture);
            const width = /^<svg[^>]* width="([^"]+)"/.exec(markup)?.[1];

            expect(
                width === undefined ||
                    width.endsWith('%') ||
                    Number(width) < NARROWEST_SCREEN,
            ).toBe(true);
        },
    );

    it('have a Dutch name of their own', () => {
        const labels = Object.values(DRAWINGS).map(({ label }) => label);

        expect(new Set(labels).size).toBe(labels.length);
    });
});
