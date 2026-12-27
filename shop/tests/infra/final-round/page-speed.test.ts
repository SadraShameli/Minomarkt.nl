import { describe, expect, it } from 'vitest';

import {
    comparePages,
    isSameSetup,
    middleOf,
    noiseOf,
    Verdict,
} from '../../../infra/final-round/page-speed/compare.ts';
import {
    PageName,
    type Reading,
    Session,
    Visit,
} from '../../../infra/final-round/page-speed/shapes.ts';

const READING: Reading = {
    bytes: 500_000,
    firstByteMs: 200,
    largestPaintMs: 1500,
    movedLayout: 0,
    pressMs: 80,
};

function visits(paints: readonly number[], more: Partial<Reading> = {}) {
    return paints.map((largestPaintMs) => ({
        ...READING,
        ...more,
        largestPaintMs,
    }));
}

function session(paints: readonly number[], more: Partial<Reading> = {}) {
    return Session.parse({
        browser: '1.0',
        computerMs: 100,
        pages: Object.values(PageName).flatMap((page) =>
            Object.values(Visit).map((visit) => ({
                address: '/',
                page,
                readings: visits(paints, more),
                visit,
            })),
        ),
        takenAt: '2030-01-09T12:00:00.000Z',
    });
}

const TODAY = session([1500, 1400, 1650, 1550, 4000]);

function verdicts(newShop: Session): readonly Verdict[] {
    return [
        ...new Set(comparePages(TODAY, newShop).map(({ verdict }) => verdict)),
    ];
}

describe('the middle visit and the noise', () => {
    it('take no notice of one odd visit', () => {
        expect(middleOf([1500, 1400, 1650, 1550, 4000])).toBe(1550);
        expect(
            noiseOf(visits([1500, 1400, 1650, 1550, 4000]), 'largestPaintMs'),
        ).toBe(150);
    });

    it('are never smaller than what can be measured', () => {
        expect(noiseOf(visits([1, 1, 1, 1, 1]), 'pressMs')).toBe(16);
    });
});

describe('a page beside today', () => {
    it.each([
        [1700, Verdict.Equal],
        [1701, Verdict.Slower],
        [1400, Verdict.Equal],
        [1399, Verdict.Faster],
    ])('with a largest paint of %i ms is %s', (paint, verdict) => {
        expect(verdicts(session(Array(5).fill(paint)))).toEqual([verdict]);
    });

    it('is slower when one measure is, also if another is faster', () => {
        const newShop = session(Array(5).fill(500), { pressMs: 200 });
        expect(verdicts(newShop)).toEqual([Verdict.Slower]);
    });

    it('is not slower because it sends more', () => {
        const newShop = session(Array(5).fill(1550), { bytes: 900_000 });
        expect(verdicts(newShop)).toEqual([Verdict.Equal]);
    });
});

describe('readings', () => {
    it.each([
        [{ computerMs: 125 }, true],
        [{ computerMs: 126 }, false],
        [{ browser: '2.0' }, false],
    ])('of %o count: %s', (more, isSame) => {
        expect(isSameSetup(TODAY, { ...TODAY, ...more })).toBe(isSame);
    });
});
