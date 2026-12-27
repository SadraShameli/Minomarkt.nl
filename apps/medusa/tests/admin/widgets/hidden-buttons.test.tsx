import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import HiddenButtons, { CLOSED_PAGES } from '~/admin/widgets/hidden-buttons';
import SecondStepReason from '~/admin/widgets/second-step-reason';
import { findRule } from '~/api/rules/index';

const { staff } = vi.hoisted(() => ({
    staff: { isOwner: true, person: { secondStepDone: true } },
}));

vi.mock('~/admin/components/access/use-staff', () => ({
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
    '/settings/translations/settings': '/admin/translations/settings/batch',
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
    it('hide the menu of a row only in the list of customers', () => {
        const rowMenu = `td:last-child ${MENU}`;
        expect(hiddenAt('/customers')).toContain(rowMenu);
        expect(hiddenAt('/customers/cus_1')).not.toContain(rowMenu);
    });

    it('are hidden for the owner too', () => {
        const hidden = hiddenAt('/products/prod_1');
        expect(hidden).toContain('/settings/translations/add-locales');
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

describe('fields of an offer that the shop does not use', () => {
    it.each(['create', 'plist_1/edit', 'plist_1/configuration'])(
        'are hidden at %s',
        (page) => {
            const hidden = hiddenAt(`/price-lists/${page}`);
            expect(hidden).toContain('radiogroup');
            expect(hidden).toContain('application');
        },
    );

    it.each(['/price-lists/plist_1', '/promotions/create'])(
        'are not touched at %s',
        (address) => {
            expect(hiddenAt(address)).not.toContain('radiogroup');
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
        expect(container.getHTML()).toContain('bg-ui-button-danger');
    });

    it('is explained until it is on', () => {
        staff.person.secondStepDone = false;
        const { container } = render(<SecondStepReason />);
        expect(container.textContent).toContain('secondStep.reason');
        expect(container.getHTML()).not.toContain('bg-ui-button-danger');
    });
});
