import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';

const TOO_MANY = 429;
const UNAVAILABLE = 503;

const STATUSES: Readonly<Partial<Record<ProblemCode, number>>> = {
    [ProblemCode.ChangedMeanwhile]: 409,
    [ProblemCode.NotAllowed]: 401,
    [ProblemCode.NotFound]: 404,
};

export const NEVER_KEPT = { 'cache-control': 'no-store' } as const;

export function refuse(problem: ShopProblem): Response {
    if (problem.code === ProblemCode.TooManyAttempts) {
        return new Response(null, {
            headers: {
                ...NEVER_KEPT,
                'retry-after': String(problem.values.waitSeconds),
            },
            status: TOO_MANY,
        });
    }
    return new Response(null, {
        headers: NEVER_KEPT,
        status: STATUSES[problem.code] ?? UNAVAILABLE,
    });
}
