import { createMedusaContainer, MedusaError } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import { describe, expect, it } from 'vitest';

import { readProblem, throwProblem } from '../../src/lib/problem.ts';

const VALUES = { state: 'preparing', person: 'Invented Person', at: null };
const PROBLEM = { code: ProblemCode.AlreadyDone, values: VALUES };

function caughtFrom(work: () => unknown): unknown {
    try {
        work();
    } catch (error) {
        return error;
    }
    throw new Error('Nothing was thrown');
}

function throwAlreadyDone(): never {
    throwProblem(ProblemCode.AlreadyDone, VALUES);
}

const refuse = createStep('problem-test-refuse', () => throwAlreadyDone());

const inner = createWorkflow('problem-test-inner', () => {
    refuse();
    return new WorkflowResponse(undefined);
});

const middle = createWorkflow('problem-test-middle', () => {
    inner.runAsStep({ input: {} });
    return new WorkflowResponse(undefined);
});

const outer = createWorkflow('problem-test-outer', () => {
    middle.runAsStep({ input: {} });
    return new WorkflowResponse(undefined);
});

describe('readProblem', () => {
    it('reads a thrown problem', () => {
        expect(readProblem(caughtFrom(throwAlreadyDone))).toEqual(PROBLEM);
    });

    it('reads a problem without values', () => {
        const error = caughtFrom(() => throwProblem(ProblemCode.CartEmpty, {}));
        expect(readProblem(error)).toEqual({
            code: ProblemCode.CartEmpty,
            values: {},
        });
    });

    it.each([
        ['one workflow', inner],
        ['a workflow inside a workflow', middle],
        ['three workflows inside each other', outer],
    ])('reads the same problem after %s', async (_name, workflow) => {
        const error: unknown = await workflow(createMedusaContainer())
            .run({ input: {} })
            .catch((thrown: unknown) => thrown);
        expect(readProblem(error)).toEqual(PROBLEM);
    });

    it('reads a problem that became plain data', () => {
        const plain: unknown = JSON.parse(
            JSON.stringify({
                code: 'shop:already_done',
                message: JSON.stringify(VALUES),
            }),
        );
        expect(readProblem(plain)).toEqual(PROBLEM);
    });

    it.each([
        'Failed to acquire lock for key "order_invented"',
        'Timed-out acquiring lock.',
    ])('gives busy for a lock that was not free: %s', (message) => {
        const error = new MedusaError(MedusaError.Types.CONFLICT, message);
        expect(readProblem(error)).toEqual({
            code: ProblemCode.Busy,
            values: {},
        });
    });

    it.each([
        ['nothing', undefined],
        ['null', null],
        ['a text', 'shop:busy'],
        ['an unknown error', new Error('Connection is closed.')],
        [
            'another conflict',
            new MedusaError(
                MedusaError.Types.CONFLICT,
                'Lost the lock for key(s) "pickup:2027-01-09"',
            ),
        ],
        [
            'an error of Medusa with a code',
            new MedusaError(
                MedusaError.Types.NOT_ALLOWED,
                '{}',
                MedusaError.Codes.INSUFFICIENT_INVENTORY,
            ),
        ],
        ['an unknown code', { code: 'shop:invented', message: '{}' }],
        ['wrong values', { code: 'shop:already_done', message: '{}' }],
        ['a message that is no JSON', { code: 'shop:busy', message: 'busy' }],
    ])('gives null for %s', (_name, error) => {
        expect(readProblem(error)).toBeNull();
    });
});
