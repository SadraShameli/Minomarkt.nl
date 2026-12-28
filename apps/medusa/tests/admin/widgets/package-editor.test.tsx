import type { AdminProduct } from '@medusajs/framework/types';
import { showWithShop } from '@minomarkt/medusa/tests/admin/components/coupons/show';
import { screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import PackageEditor from '~/admin/widgets/package-editor';

function show(type: string | null, role: 'owner' | 'staff' = 'owner'): void {
    showWithShop(
        <>
            <PackageEditor
                data={
                    {
                        id: 'prod_1',
                        type: type === null ? null : { value: type },
                    } as AdminProduct
                }
            />
            <p>ready</p>
        </>,
        () => ({}),
        role,
    );
}

it('leads from a package to its editor', async () => {
    show('pakket');
    const link = await screen.findByRole('link', { name: 'packages.edit' });
    expect(link.getAttribute('href')).toBe('/pakketten/prod_1');
});

it.each([
    { role: 'owner', type: null },
    { role: 'staff', type: 'pakket' },
] as const)('shows nothing to $role at type $type', async ({ role, type }) => {
    show(type, role);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByText('ready')).toBeDefined();
    expect(screen.queryByRole('link')).toBeNull();
});
