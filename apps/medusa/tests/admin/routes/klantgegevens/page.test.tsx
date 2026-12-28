import { submitFormOf } from '@minomarkt/medusa/tests/admin/submit-form-of';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import PeoplePage from '~/admin/routes/klantgegevens/page';

const { askShop } = vi.hoisted(() => ({ askShop: vi.fn() }));

vi.mock('~/admin/components/access/ask-shop', () => ({
    askShop,
}));

const GUEST = {
    contact: {
        email: null,
        firstName: 'Noor',
        lastName: 'Verzonnen',
        phone: '+31612345678',
    },
    customerId: null,
    customerSince: null,
    guestKey: 'order_first',
    kind: 'guest',
    lastOrderAt: null,
    orders: 2,
    pickedUpOrders: 1,
    sameEmailAsAnother: false,
};

const ACCOUNT = {
    ...GUEST,
    contact: { ...GUEST.contact, firstName: 'Sem' },
    customerId: 'cus_1',
    guestKey: null,
    kind: 'customer',
};

function Address() {
    const { pathname, search } = useLocation();
    return <output data-testid="place">{`${pathname}${search}`}</output>;
}

function show(): void {
    render(
        <QueryClientProvider client={new QueryClient()}>
            <MemoryRouter initialEntries={['/klantgegevens']}>
                <Address />
                <Routes>
                    <Route element={<PeoplePage />} path="/klantgegevens" />
                    <Route element={null} path="*" />
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>,
    );
}

function search(words: string): void {
    const field = screen.getByLabelText('people.field');
    fireEvent.change(field, { target: { value: words } });
    submitFormOf(field);
}

beforeEach(() => {
    askShop.mockReset().mockResolvedValue({
        answer: { people: [GUEST, ACCOUNT] },
        isDone: true,
    });
});

describe('the page Klantgegevens', () => {
    it('sends the words in the body and never in an address', async () => {
        show();
        search('0612345678');
        await screen.findByText('Noor Verzonnen');
        expect(askShop).toHaveBeenCalledWith('/admin/shop/people/find', {
            body: { words: '0612345678' },
        });
        expect(screen.getByTestId('place').textContent).toBe('/klantgegevens');
    });

    it('does not search for one letter', () => {
        show();
        search('n');
        expect(askShop).not.toHaveBeenCalled();
    });

    it('opens a guest here', async () => {
        show();
        search('noor');
        fireEvent.click(
            await screen.findByRole('button', { name: /Noor Verzonnen/ }),
        );
        await waitFor(() => {
            expect(screen.getByTestId('place').textContent).toBe(
                '/klantgegevens?gast=order_first',
            );
        });
    });

    it('opens an account on the page of Medusa', async () => {
        show();
        search('sem');
        fireEvent.click(
            await screen.findByRole('button', { name: /Sem Verzonnen/ }),
        );
        await waitFor(() => {
            expect(screen.getByTestId('place').textContent).toBe(
                '/customers/cus_1',
            );
        });
    });
});
