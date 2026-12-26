import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { VatClass } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';

const ClassOfRule = z.enum(VatClass);

export async function readVatClasses(
    scope: MedusaContainer,
    productIds: readonly string[],
): Promise<ReadonlyMap<string, VatClass>> {
    const rules = await scope.resolve(Modules.TAX).listTaxRateRules(
        { reference: 'product', reference_id: [...productIds] },
        { relations: ['tax_rate'] },
    );
    const classes = new Map<string, VatClass>();
    for (const { reference_id, tax_rate } of rules) {
        const vatClass = ClassOfRule.safeParse(tax_rate?.code);
        if (vatClass.success) {
            classes.set(reference_id, vatClass.data);
        }
    }
    return classes;
}

export const requireVatRate = createStep(
    'require-vat-rate',
    async (
        { productIds }: { productIds: readonly string[] },
        { container },
    ) => {
        const classes = await readVatClasses(container, productIds);
        if (productIds.some((id) => !classes.has(id))) {
            throwProblem(ProblemCode.DetailsMissing, {
                fields: [{ field: 'vatClass', fault: DetailFault.Required }],
            });
        }
        return new StepResponse(null);
    },
);
