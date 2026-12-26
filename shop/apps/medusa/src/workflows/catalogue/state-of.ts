import { createHash } from 'node:crypto';

import { ProblemCode } from '@minomarkt/shared/problems';

import { throwProblem } from '../../lib/problem.ts';

export function stateOf(content: unknown): string {
    return createHash('sha256').update(JSON.stringify(content)).digest('hex');
}

export function refuseOtherState(now: string, seen: string | null): void {
    if (now !== seen) {
        throwProblem(ProblemCode.ChangedMeanwhile, {
            at: null,
            person: null,
            start: null,
            state: null,
        });
    }
}

export function requireSameState(content: unknown, seen: string | null): void {
    refuseOtherState(stateOf(content), seen);
}
