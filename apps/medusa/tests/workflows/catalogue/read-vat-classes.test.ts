import { asValue } from '@medusajs/framework/awilix';
import {
    ContainerRegistrationKeys,
    createMedusaContainer,
} from '@medusajs/framework/utils';
import { expect, it, vi } from 'vitest';

import { readVatClasses } from '~/workflows/catalogue/read-vat-classes';

it('gives the class of a dish by its last rule, and nothing for an unknown one', async () => {
    const raw = vi.fn(async () => ({
        rows: [
            { class: 'high', id: 'prod_1' },
            { class: 'low', id: 'prod_1' },
        ],
    }));
    const scope = createMedusaContainer();
    scope.register(ContainerRegistrationKeys.PG_CONNECTION, asValue({ raw }));
    const classes = await readVatClasses(scope, ['prod_1', 'prod_2']);
    expect([...classes]).toEqual([['prod_1', 'low']]);
    expect(raw).toHaveBeenCalledWith(expect.any(String), [
        ['low', 'high'],
        ['prod_1', 'prod_2'],
    ]);
});
