import { describe, expect, it } from 'vitest';

import { ProblemCode } from '../src/problems.ts';
import { ShopProblem } from '../src/shapes/problem.ts';

const named = { id: 'invented_1', name: 'Verzonnen pakket' };

describe('a problem that names records', () => {
    it.each([
        { code: ProblemCode.StillUsed, values: { by: [named] } },
        { code: ProblemCode.ConditionCircle, values: { groups: [named] } },
    ])('$code keeps the names', (problem) => {
        expect(ShopProblem.parse(problem)).toEqual(problem);
    });

    it.each([
        { code: ProblemCode.StillUsed, values: { by: [] } },
        { code: ProblemCode.ConditionCircle, values: { groups: [] } },
    ])('$code never comes without a name', (problem) => {
        expect(ShopProblem.safeParse(problem).success).toBe(false);
    });
});
