import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import HiddenButtons, {
    CLOSED_PAGES,
} from '../../../src/admin/widgets/hidden-buttons.tsx';
import SecondStepReason from '../../../src/admin/widgets/second-step-reason.tsx';
import { findRule } from '../../../src/api/rules/index.ts';

const { staff } = vi.hoisted(() => ({
    staff: { isOwner: true, person: { secondStepDone: true } },
}));

vi.mock('../../../src/admin/components/access/use-staff.ts', () => ({
    useStaff: () => staff,
}));

const MENU = 'button[aria-haspopup="menu"]';

const MADE_AT: Readonly<Record<string, string>> = {
    '/campaigns/create': '/admin/campaigns',
    '/customer-groups/create': '/admin/customer-groups',
    '/customers/create': '/admin/customers',
    '/inventory/create': '/admin/inventory-items',
    '/product-options/create': '/admin/product-options',
    '/products/create': '/admin/products',
    '/reservations/create': '/admin/reservations',
    '/settings/locations/create': '/admin/stock-locations',
    '/settings/locations/shipping-option-types/create':
        '/admin/shipping-option-types',
    '/settings/locations/shipping-profiles/create': '/admin/shipping-profiles',
    '/settings/product-types/create': '/admin/product-types',
    '/settings/publishable-api-keys/create': '/admin/api-keys',
    '/settings/refund-reasons/create': '/admin/refund-reasons',
    '/settings/regions/create': '/admin/regions',
    '/settings/sales-channels/create': '/admin/sales-channels',
    '/settings/secret-api-keys/create': '/admin/api-keys',
    '/settings/tax-regions/create': '/admin/tax-regions',
};

function hiddenAt(address: string): string {
    const { container } = render(
        <MemoryRouter initialEntries={[address]}>
            <HiddenButtons />
        </MemoryRouter>,
    );
    return container.querySelector('style')?.textContent ?? '';
}

beforeEach(() => {
    staff.isOwner = true;
    staff.person.secondStepDone = true;
});

describe('buttons of Medusa that nobody may use', () => {
    it('are hidden for the owner too', () => {
        const hidden = hiddenAt('/products/prod_1');
        expect(hidden).toContain('/settings/translations');
        expect(hidden).toContain('/products/create');
        expect(hidden).not.toContain(MENU);
    });

    it.each(Object.entries(MADE_AT))(
        'include %s, because its address is closed',
        (page, address) => {
            expect(findRule('POST', address)).toBeNull();
            expect(CLOSED_PAGES).toContain(page);
        },
    );

    it.each(['/categories', '/price-lists', '/promotions'])(
        'leave the button to make something at %s alone',
        (address) => {
            expect(hiddenAt(address)).not.toContain(`"${address}/create"`);
        },
    );
});

describe('buttons of Medusa that staff may not use', () => {
    beforeEach(() => {
        staff.isOwner = false;
    });

    it.each(['/products/prod_1', '/categories/pcat_1', '/inventory/item_1'])(
        'are hidden at %s',
        (address) => {
            expect(hiddenAt(address)).toContain(`main ${MENU}`);
        },
    );

    it('leave the sorting above a list alone', () => {
        const hidden = hiddenAt('/products');
        expect(hidden).toContain(`main td ${MENU}`);
        expect(hidden).not.toContain(`main ${MENU}`);
    });

    it.each(['/orders/order_1', '/bonnen', '/afhalen'])(
        'are not touched at %s',
        (address) => {
            expect(hiddenAt(address)).not.toContain(MENU);
        },
    );
});

describe('the second step on the profile page', () => {
    it('has no button to switch it off, because it is compulsory', () => {
        const { container } = render(<SecondStepReason />);
        expect(container.innerHTML).toContain('bg-ui-button-danger');
    });

    it('is explained until it is on', () => {
        staff.person.secondStepDone = false;
        const { container } = render(<SecondStepReason />);
        expect(container.textContent).toContain('secondStep.reason');
        expect(container.innerHTML).not.toContain('bg-ui-button-danger');
    });
});
