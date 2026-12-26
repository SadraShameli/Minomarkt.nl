import { Role } from '@minomarkt/shared/values/people';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import HiddenButtons, {
    CLOSED_PAGES,
    OWNER_PAGES,
} from '../../../src/admin/widgets/hidden-buttons.tsx';
import SecondStepReason from '../../../src/admin/widgets/second-step-reason.tsx';
import { findRule } from '../../../src/api/rules/index.ts';
import { Access } from '../../../src/api/rules/types.ts';

const MADE_AT: Readonly<Record<string, string>> = {
    '/campaigns/create': '/admin/campaigns',
    '/categories/create': '/admin/product-categories',
    '/customer-groups/create': '/admin/customer-groups',
    '/customers/create': '/admin/customers',
    '/inventory/create': '/admin/inventory-items',
    '/price-lists/create': '/admin/price-lists',
    '/product-options/create': '/admin/product-options',
    '/products/create': '/admin/products',
    '/promotions/create': '/admin/promotions',
    '/reservations/create': '/admin/reservations',
    '/settings/locations/create': '/admin/stock-locations',
    '/settings/locations/shipping-option-types/create':
        '/admin/shipping-option-types',
    '/settings/locations/shipping-profiles/create': '/admin/shipping-profiles',
    '/settings/product-tags/create': '/admin/product-tags',
    '/settings/product-types/create': '/admin/product-types',
    '/settings/publishable-api-keys/create': '/admin/api-keys',
    '/settings/refund-reasons/create': '/admin/refund-reasons',
    '/settings/regions/create': '/admin/regions',
    '/settings/sales-channels/create': '/admin/sales-channels',
    '/settings/secret-api-keys/create': '/admin/api-keys',
    '/settings/tax-regions/create': '/admin/tax-regions',
    '/settings/users/invite': '/admin/invites',
};

function show(widget: 'buttons' | 'profile', role: Role, isDone = true) {
    vi.stubGlobal('fetch', async () =>
        Response.json({
            email: 'invented@example.test',
            id: 'staff_invented',
            name: 'Invented Person',
            role,
            secondStepDone: isDone,
            telegramNumbers: [],
            userId: 'user_invented',
        }),
    );
    return render(
        <QueryClientProvider client={new QueryClient()}>
            {widget === 'buttons' ? <HiddenButtons /> : <SecondStepReason />}
        </QueryClientProvider>,
    ).container;
}

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('a button to a page that makes something', () => {
    it.each(Object.entries(MADE_AT))(
        '%s is hidden when its address is closed',
        (page, address) => {
            const role = findRule('POST', address)?.role;
            const pages: readonly string[] =
                role === Access.Owner ? OWNER_PAGES : CLOSED_PAGES;
            expect([undefined, Access.Owner]).toContain(role);
            expect(pages).toContain(page);
        },
    );

    it('of the owner is hidden for staff only', async () => {
        const staff = show('buttons', Role.Staff);
        expect(staff.innerHTML).toContain('/categories/create');
        const owner = show('buttons', Role.Owner);
        await waitFor(() =>
            expect(owner.innerHTML).not.toContain('/categories/create'),
        );
        expect(owner.innerHTML).toContain('/customers/create');
    });
});

describe('the second step on the profile page', () => {
    it('has no button to switch it off, because it is compulsory', async () => {
        const page = show('profile', Role.Staff);
        await waitFor(() =>
            expect(page.innerHTML).toContain('bg-ui-button-danger'),
        );
    });

    it('is explained until it is on', async () => {
        const page = show('profile', Role.Staff, false);
        await waitFor(() =>
            expect(page.textContent).toContain('secondStep.reason'),
        );
        expect(page.innerHTML).not.toContain('bg-ui-button-danger');
    });
});
