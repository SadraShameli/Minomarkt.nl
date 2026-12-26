import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
} from '@medusajs/framework/utils';
import { beforeEach, expect, it, vi } from 'vitest';

import { PACKAGE_TYPE } from '../../../../src/lib/hidden-products.ts';
import { readProblem } from '../../../../src/lib/problem.ts';
import { checkPreviewCode } from '../../../../src/workflows/catalogue/preview-code.ts';
import { readPreviewAddress } from '../../../../src/workflows/catalogue/read/read-preview-address.ts';

const { readEnvironment } = vi.hoisted(() => ({ readEnvironment: vi.fn() }));

vi.mock('../../../../src/environment.ts', () => ({ readEnvironment }));

function scopeWith(products: readonly object[]): MedusaContainer {
    const services: Readonly<Record<string, unknown>> = {
        [ContainerRegistrationKeys.QUERY]: {
            graph: async () => ({ data: products }),
        },
        [Modules.PRODUCT]: { retrieveProduct: async () => products[0] },
    };
    return {
        resolve: (name: string) => services[name],
    } as unknown as MedusaContainer;
}

beforeEach(() => {
    readEnvironment.mockReturnValue({
        SETTINGS_KEY: 'invented'.repeat(4),
        SITE_ADDRESS: 'https://shop.example.test',
    });
});

it.each([
    { kind: 'dish', type: null },
    { kind: 'package', type: { value: PACKAGE_TYPE } },
])('opens the site with a code for one $kind', async ({ kind, type }) => {
    const { address } = await readPreviewAddress(
        scopeWith([{ handle: 'soep', id: 'prod_1', type }]),
        'prod_1',
    );
    const { origin, pathname, searchParams } = new URL(address);
    expect(origin + pathname).toBe('https://shop.example.test/voorbeeld/');
    expect(searchParams.get('address')).toBe('soep');
    expect(searchParams.get('kind')).toBe(kind);
    expect(checkPreviewCode(searchParams.get('code') ?? '')).toBe('prod_1');
});

it('refuses a product that is not there', async () => {
    const problem = await readPreviewAddress(scopeWith([]), 'prod_2').catch(
        readProblem,
    );
    expect(problem).toMatchObject({ code: 'not_found' });
});
