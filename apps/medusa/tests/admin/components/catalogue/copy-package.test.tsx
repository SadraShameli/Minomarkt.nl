import { showWithShop } from '@minomarkt/medusa/tests/admin/components/coupons/show';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { copyOf, CopyPackage } from '~/admin/components/catalogue/copy-package';
import type { PackageForStaff } from '~/workflows/catalogue/read/read-packages';
import { NewPackage } from '~/workflows/catalogue/save-package';
import { PRODUCT_STATUS } from '~/workflows/catalogue/schemas';

vi.mock('@medusajs/dashboard/components', () => ({ Combobox: () => null }));

const stored: PackageForStaff = {
    id: 'pack_1',
    package: {
        description: 'Voor een verzonnen avond',
        details: {
            position: 3,
            price_rule: 'percent',
            publish_at: '2027-01-01T11:00:00.000Z',
            search_description: null,
            search_title: null,
            square_photo: null,
            subtitle: 'Voor twee',
            value: 1000,
        },
        handle: 'verzonnen-pakket',
        items: [{ amount: 2, position: 0, product_id: 'prod_1' }],
        photos: [],
        shape: 1,
        status: PRODUCT_STATUS.Published,
        subject: 'package',
        subtitle: null,
        title: 'Verzonnen pakket',
    },
    price: { percentHundredths: 1000, rule: 'percent' },
    version: 'version_1',
};

it('takes everything along except the address, the state and the plan', () => {
    const copy = copyOf(stored);

    expect(copy).not.toHaveProperty('handle');
    expect(copy).not.toHaveProperty('status');
    expect(NewPackage.parse(copy)).toMatchObject({
        description: 'Voor een verzonnen avond',
        items: [{ amount: 2, product_id: 'prod_1' }],
        price: { percentHundredths: 1000, rule: 'percent' },
        publish_at: null,
        subtitle: 'Voor twee',
        title: 'Verzonnen pakket (kopie)',
    });
});

it('opens the copy after it is made', async () => {
    const onCopied = vi.fn();
    showWithShop(<CopyPackage onCopied={onCopied} stored={stored} />, () => ({
        fields: [],
        productId: 'pack_2',
    }));

    fireEvent.click(screen.getByRole('button', { name: 'packages.copy' }));

    await waitFor(() => expect(onCopied).toHaveBeenCalledWith('pack_2'));
});
