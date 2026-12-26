import { ProblemCode } from '@minomarkt/shared/problems';
import { describe, expect, it, vi } from 'vitest';

import { readProblem } from '../../../src/lib/problem.ts';
import {
    expiryOfCorrection,
    PointsCorrection,
} from '../../../src/workflows/customers/correct-points.ts';

vi.mock('../../../src/workflows/access/log-action.ts', () => ({
    logAction: vi.fn(),
}));

const NOW = new Date('2027-01-09T12:00:00Z');

function accepts(changes: Record<string, unknown>): boolean {
    return PointsCorrection.safeParse({
        points: 50,
        reason: 'Verzonnen',
        ...changes,
    }).success;
}

function faultOf(expiresOn: string, points: number) {
    try {
        expiryOfCorrection({ expiresOn, points }, NOW);
        return null;
    } catch (error) {
        return readProblem(error);
    }
}

describe('what may be corrected', () => {
    it.each([
        [{}, true],
        [{ points: -100_000 }, true],
        [{ points: 100_000 }, true],
        [{ points: 0 }, false],
        [{ points: 100_001 }, false],
        [{ points: -100_001 }, false],
        [{ points: 1.5 }, false],
        [{ reason: ' ' }, false],
        [{ reason: 'a'.repeat(120) }, true],
        [{ reason: 'a'.repeat(121) }, false],
    ])('%j: %s', (changes, isAccepted) => {
        expect(accepts(changes)).toBe(isAccepted);
    });
});

describe('expiryOfCorrection', () => {
    it('never expires without a day', () => {
        expect(
            expiryOfCorrection({ expiresOn: null, points: 50 }, NOW),
        ).toBeNull();
    });

    it('expires at the start of that day in the shop', () => {
        expect(
            expiryOfCorrection({ expiresOn: '2027-01-10', points: 50 }, NOW),
        ).toEqual(new Date('2027-01-09T23:00:00Z'));
    });

    it.each([
        ['2027-01-08', 50],
        ['2027-01-09', 50],
        ['2027-02-01', -50],
    ])('refuses %s with %i points', (expiresOn, points) => {
        expect(faultOf(expiresOn, points)).toMatchObject({
            code: ProblemCode.DetailsMissing,
            values: { fields: [{ field: 'expiresOn' }] },
        });
    });
});
