import { asValue } from '@medusajs/framework/awilix';
import { createMedusaContainer, Modules } from '@medusajs/framework/utils';
import { expect, it } from 'vitest';

import { readVatClasses } from '../../../src/workflows/catalogue/read-vat-classes.ts';

it('gives the class of a dish, and nothing for an unknown one', async () => {
    const scope = createMedusaContainer();
    scope.register(
        Modules.TAX,
        asValue({
            listTaxRateRules: async () => [
                { reference_id: 'prod_1', tax_rate: { code: 'low' } },
                { reference_id: 'prod_2', tax_rate: { code: 'zero' } },
            ],
        }),
    );
    const classes = await readVatClasses(scope, ['prod_1', 'prod_2', 'prod_3']);
    expect([...classes]).toEqual([['prod_1', 'low']]);
});
