import { describe, expect, it } from 'vitest';

import {
    allowedZoom,
    FILM_GAP,
    insideFilm,
    layFilm,
    limitsOf,
    nearestPage,
    pageToRest,
    placeOfPage,
    zoomedAt,
} from '~/features/menu-designs/board/film-place';

const VIEW = { height: 500, width: 1000 };
const TALL = { heightPx: 1000, widthPx: 500 };
const WIDE = { heightPx: 500, widthPx: 2000 };
const FILM = layFilm([TALL, TALL, TALL], VIEW);

describe('the film of the viewer', () => {
    it('fits each page in the window and puts the first in the middle', () => {
        expect(FILM.pages.map(({ left, width }) => [left, width])).toEqual([
            [375, 250],
            [375 + 250 + FILM_GAP, 250],
            [375 + 2 * (250 + FILM_GAP), 250],
        ]);
        expect(FILM.height).toBe(500);
        expect(placeOfPage(FILM, 0, 1)).toEqual({ scale: 1, x: 0, y: 0 });
        expect(placeOfPage(FILM, 2, 1).x).toBe(VIEW.width - FILM.width);
    });

    it('puts a low page halfway the height', () => {
        const film = layFilm([WIDE], VIEW);

        expect(film.pages[0]).toMatchObject({ height: 250, width: 1000 });
        expect(placeOfPage(film, 0, 1)).toEqual({ scale: 1, x: 0, y: 125 });
        expect(placeOfPage(film, 0, 4)).toEqual({ scale: 4, x: 0, y: 0 });
    });

    it.each([0, 1, 2])('knows that page %d is in the middle', (index) => {
        expect(nearestPage(FILM, placeOfPage(FILM, index, 1))).toBe(index);
        expect(nearestPage(FILM, placeOfPage(FILM, index, 3))).toBe(index);
    });

    it('goes one page on after a short swipe and not after a touch', () => {
        const swiped = (from: number, by: number): number => {
            const place = placeOfPage(FILM, from, 1);

            return pageToRest(
                FILM,
                { ...place, x: place.x + by },
                { from, scale: 1, wasEnlarged: false },
            );
        };

        expect(swiped(1, -60)).toBe(2);
        expect(swiped(1, 60)).toBe(0);
        expect(swiped(1, 10)).toBe(1);
        expect(swiped(0, 60)).toBe(0);
        expect(swiped(2, -60)).toBe(2);
    });

    it.each([-200, -60, 60, 200])(
        'stays on its page when it is made to fit %dpx beside it',
        (by) => {
            const place = placeOfPage(FILM, 1, 1);

            expect(
                pageToRest(
                    FILM,
                    { ...place, x: place.x + by },
                    { from: 1, scale: 1, wasEnlarged: true },
                ),
            ).toBe(1);
        },
    );

    it('rests on the page in view while it is large', () => {
        expect(
            pageToRest(FILM, placeOfPage(FILM, 2, 3), {
                from: 0,
                scale: 3,
                wasEnlarged: true,
            }),
        ).toBe(2);
    });

    it('keeps the clicked spot in its place', () => {
        const point = { x: 520, y: 200 };
        const { scale, x, y } = zoomedAt(FILM, placeOfPage(FILM, 1, 1), {
            index: 1,
            point,
            scale: 4,
        });
        const before = point.x - placeOfPage(FILM, 1, 1).x;

        expect(scale).toBe(4);
        expect(x + before * 4).toBeCloseTo(point.x);
        expect(y + point.y * 4).toBeCloseTo(point.y);
    });

    it('fits the page again', () => {
        const large = zoomedAt(FILM, placeOfPage(FILM, 1, 1), {
            index: 1,
            point: { x: 450, y: 10 },
            scale: 3,
        });

        expect(
            zoomedAt(FILM, large, {
                index: 1,
                point: { x: 0, y: 0 },
                scale: 1,
            }),
        ).toEqual(placeOfPage(FILM, 1, 1));
    });

    it('never leaves the film', () => {
        const start = insideFilm(FILM, { scale: 4, x: 9999, y: 9999 });
        const end = insideFilm(FILM, { scale: 4, x: -9999, y: -9999 });

        expect(start).toEqual({ scale: 4, x: -375 * 4, y: 0 });
        expect(end.x + (FILM.width - 375) * 4).toBe(VIEW.width);
        expect(end.y).toBe(500 - 500 * 4);
    });

    it.each([1, 2, 4])('gives the same limits to the library at %d', (at) => {
        const limits = limitsOf(FILM, at);
        const start = insideFilm(FILM, { scale: at, x: 9999, y: 9999 });
        const end = insideFilm(FILM, { scale: at, x: -9999, y: -9999 });

        expect(limits.maxPositionX * at).toBeCloseTo(start.x);
        expect(limits.maxPositionY * at).toBeCloseTo(start.y);
        expect(
            VIEW.width * (1 - at) + limits.minPositionX * at,
        ).toBeCloseTo(end.x);
        expect(
            VIEW.height * (1 - at) + limits.minPositionY * at,
        ).toBeCloseTo(end.y);
    });

    it.each([
        [0.5, 1],
        [1.05, 1],
        [1.5, 1.5],
        [4.5, 4],
    ])('turns a zoom of %d into %d', (wanted, allowed) => {
        expect(allowedZoom(wanted)).toBe(allowed);
    });
});
