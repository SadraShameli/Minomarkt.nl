import { createHash } from 'node:crypto';

import { ProblemCode } from '@minomarkt/shared/problems';

import { throwProblem } from '../../lib/problem.ts';

export function stateOf(content: unknown): string {
    return createHash('sha256').update(JSON.stringify(content)).digest('hex');
}

export function requireSameState(content: unknown, seen: string | null): void {
    if (stateOf(content) !== seen) {
        throwProblem(ProblemCode.ChangedMeanwhile, {
            at: null,
            person: null,
            start: null,
            state: null,
        });
    }
}
