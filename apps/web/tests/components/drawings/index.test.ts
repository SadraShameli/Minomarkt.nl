import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { DrawingName, DRAWINGS } from '~/components/drawings';
import { MovementName, MOVEMENTS } from '~/components/drawings/motions';

const NARROWEST_SCREEN = 320;

const DRAWN_BY_ACCOUNT: readonly MovementName[] = [MovementName.PointsPizza];

function partsIn(name: DrawingName): ReadonlySet<string | undefined> {
    const markup = renderToStaticMarkup(createElement(DRAWINGS[name].Picture));

    return new Set(
        [...markup.matchAll(/data-part="([^"]+)"/g)].map(([, part]) => part),
    );
}

describe('the drawings', () => {
    it.each(Object.values(DrawingName))('has a picture for %s', (name) => {
        const markup = renderToStaticMarkup(
            createElement(DRAWINGS[name].Picture),
        );

        expect(markup).toMatch(/^<svg aria-hidden="true".+<\/svg>$/s);
    });

    it.each(Object.values(DrawingName))(
        'keep %s inside the smallest screen before its style is there',
        (name) => {
            const markup = renderToStaticMarkup(
                createElement(DRAWINGS[name].Picture),
            );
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

    it.each(Object.values(DrawingName))(
        'have every part that the movement of %s names',
        (name) => {
            const { movement } = DRAWINGS[name];
            const named = movement === null ? [] : MOVEMENTS[movement].parts;
            const drawn = partsIn(name);

            expect(named.filter((part) => !drawn.has(part))).toEqual([]);
        },
    );

    it('use every movement, except the one of the account', () => {
        const used = new Set(
            Object.values(DRAWINGS).map(({ movement }) => movement),
        );

        expect(
            Object.values(MovementName).filter((name) => !used.has(name)),
        ).toEqual(DRAWN_BY_ACCOUNT);
    });
});
