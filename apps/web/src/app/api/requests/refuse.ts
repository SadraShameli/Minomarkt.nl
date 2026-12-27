import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';

const TOO_MANY = 429;
const UNAVAILABLE = 503;

export const NEVER_KEPT = { 'cache-control': 'no-store' } as const;

export function refuse(problem: ShopProblem): Response {
    return problem.code === ProblemCode.TooManyAttempts
        ? new Response(null, {
              headers: {
                  ...NEVER_KEPT,
                  'retry-after': String(problem.values.waitSeconds),
              },
              status: TOO_MANY,
          })
        : new Response(null, { headers: NEVER_KEPT, status: UNAVAILABLE });
}
