import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { VatClass } from '@minomarkt/shared/values/order';
import { z } from 'zod';

const ClassOfRule = z.enum(VatClass);

export async function readVatClasses(
    scope: MedusaContainer,
    productIds: readonly string[] | null,
): Promise<ReadonlyMap<string, VatClass>> {
    const rules = await scope.resolve(Modules.TAX).listTaxRateRules(
        {
            reference: 'product',
            ...(productIds !== null && { reference_id: [...productIds] }),
        },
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
