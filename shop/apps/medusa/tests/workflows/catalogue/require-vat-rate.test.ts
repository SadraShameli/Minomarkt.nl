import { asValue } from '@medusajs/framework/awilix';
import { createMedusaContainer, Modules } from '@medusajs/framework/utils';
import {
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import { describe, expect, it } from 'vitest';

import { readProblem } from '../../../src/lib/problem.ts';
import { requireVatRate } from '../../../src/workflows/catalogue/require-vat-rate.ts';

const publish = createWorkflow(
    'vat-test-publish',
    (input: WorkflowData<{ productIds: string[] }>) => {
        requireVatRate(input);
        return new WorkflowResponse(undefined);
    },
);

async function problemWith(rules: readonly object[]) {
    const scope = createMedusaContainer();
    scope.register(
        Modules.TAX,
        asValue({ listTaxRateRules: async () => rules }),
    );
    const error: unknown = await publish(scope)
        .run({ input: { productIds: ['prod_1', 'prod_2'] } })
        .then(() => null)
        .catch((thrown: unknown) => thrown);
    return error === null ? null : readProblem(error);
}

const LOW = { reference_id: 'prod_1', tax_rate: { code: 'low' } };
const HIGH = { reference_id: 'prod_2', tax_rate: { code: 'high' } };

describe('requireVatRate', () => {
    it('lets dishes with a class through', async () => {
        await expect(problemWith([LOW, HIGH])).resolves.toBeNull();
    });

    it.each([
        ['no rule', [LOW]],
        [
            'an unknown class',
            [LOW, { reference_id: 'prod_2', tax_rate: { code: 'zero' } }],
        ],
    ])('refuses a dish with %s', async (_name, rules) => {
        await expect(problemWith(rules)).resolves.toEqual({
            code: ProblemCode.DetailsMissing,
            values: { fields: [{ field: 'vatClass', fault: 'required' }] },
        });
    });
});
