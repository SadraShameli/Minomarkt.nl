import type { AdminCustomer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import CustomerAccount from '~/admin/widgets/customer-account';

const { askShop, run, staff } = vi.hoisted(() => ({
    askShop: vi.fn(),
    run: vi.fn(),
    staff: { isOwner: true, isPending: false },
}));

vi.mock('~/admin/components/access/ask-shop', () => ({
    askShop,
}));
vi.mock('~/admin/components/access/use-staff', () => ({
    useStaff: () => staff,
}));
vi.mock('~/admin/components/access/use-confirmed-action', () => ({
    useConfirmedAction: () => ({ isRunning: false, run }),
}));

const OFF = { isOn: false, refusedAt: null, since: null };

const HOME = {
    address_1: 'Voorbeeldstraat',
    address_2: '12',
    address_name: 'Thuis',
    city: 'Voorbeeldstad',
    company: '',
    first_name: 'Noor',
    id: 'cuaddr_1',
    isDefault: true,
    last_name: 'Verzonnen',
    phone: '',
    postal_code: '1234AB',
    savedState: 'seen_1',
};

const PERSON = {
    blockedAddress: null,
    contact: {
        email: 'noor@example.test',
        firstName: 'Noor',
        lastName: 'Verzonnen',
        phone: '',
    },
    customerId: 'cus_1',
    customerSince: '2026-05-01T10:00:00.000Z',
    emailConfirmed: true,
    expiryIsUnknown: false,
    guestKey: null,
    kind: 'customer',
    lastOrderAt: null,
    lastSignInAt: null,
    orders: 0,
    pickedUpOrders: 0,
    points: { balance: 0, held: 0, nextExpiry: null, pending: 0 },
    sameEmailAsAnother: false,
    signInWays: ['google'],
};

const ACCOUNT = {
    addresses: [HOME],
    allergens: { agreedAt: null, names: [] },
    messages: { newsletter: OFF, reminder: OFF, reviewRequest: OFF },
    refusedMeasuring: false,
    savedDishes: [],
};

function show(changes: object = {}, account: object | null = ACCOUNT): void {
    askShop.mockResolvedValue({
        answer: {
            account,
            orders: { orders: [], total: 0 },
            person: { ...PERSON, ...changes },
            points: null,
        },
        isDone: true,
    });
    render(
        <QueryClientProvider client={new QueryClient()}>
            <MemoryRouter>
                <CustomerAccount data={{ id: 'cus_1' } as AdminCustomer} />
            </MemoryRouter>
        </QueryClientProvider>,
    );
}

async function press(name: string): Promise<void> {
    fireEvent.click(await screen.findByRole('button', { name }));
}

beforeEach(() => {
    vi.clearAllMocks();
    run.mockResolvedValue({ answer: { customerId: 'cus_1' }, isDone: true });
    staff.isOwner = true;
});

describe('the block Account', () => {
    it('shows staff the facts without a button', async () => {
        staff.isOwner = false;
        show();
        expect(await screen.findByText('account.confirmed')).toBeTruthy();
        expect(screen.getByText('account.neverSignedIn')).toBeTruthy();
        expect(screen.getByText(/Voorbeeldstraat 12/)).toBeTruthy();
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('sends a password link along when Google is the only way', async () => {
        show();
        await press('account.disconnectGoogle');
        await waitFor(() => {
            expect(run).toHaveBeenCalledWith(
                expect.objectContaining({
                    address: '/admin/shop/customers/cus_1',
                    body: { withPasswordLink: true, work: 'google' },
                }),
            );
        });
    });

    it('sends a new email address and shows its fault', async () => {
        run.mockResolvedValue({
            isDone: false,
            problem: {
                code: ProblemCode.DetailsMissing,
                values: { fields: [{ fault: 'invalid', field: 'email' }] },
            },
        });
        show();
        await press('account.changeEmail');
        fireEvent.change(screen.getByLabelText('account.fields.email'), {
            target: { value: 'nieuw@example.test' },
        });
        await press('account.next');
        expect(await screen.findByRole('alert')).toBeTruthy();
        expect(run).toHaveBeenCalledWith(
            expect.objectContaining({
                body: { email: 'nieuw@example.test', work: 'email' },
            }),
        );
    });

    it('keeps the default when an address changes', async () => {
        show();
        await press('account.address.change');
        fireEvent.change(screen.getByLabelText('account.fields.city'), {
            target: { value: 'Andere stad' },
        });
        await press('account.next');
        await waitFor(() => {
            expect(run).toHaveBeenCalledWith(
                expect.objectContaining({
                    address: '/admin/shop/customers/cus_1',
                    body: {
                        address: expect.objectContaining({
                            city: 'Andere stad',
                            is_default_shipping: true,
                        }) as unknown,
                        addressId: 'cuaddr_1',
                        seen: 'seen_1',
                        work: 'address',
                    },
                }),
            );
        });
    });

    it('sends the name and phone that were seen', async () => {
        show();
        await press('account.changeDetails');
        fireEvent.change(screen.getByLabelText('account.fields.firstName'), {
            target: { value: 'Sem' },
        });
        await press('account.next');
        await waitFor(() => {
            expect(run).toHaveBeenCalledWith(
                expect.objectContaining({
                    body: {
                        firstName: 'Sem',
                        lastName: 'Verzonnen',
                        phone: '',
                        seen: {
                            firstName: 'Noor',
                            lastName: 'Verzonnen',
                            phone: '',
                        },
                        work: 'details',
                    },
                }),
            );
        });
    });

    it('reads the customer again when an address was changed', async () => {
        run.mockResolvedValue({
            isDone: false,
            problem: { code: ProblemCode.ChangedMeanwhile, values: {} },
        });
        show();
        await press('account.address.remove');
        await waitFor(() => {
            expect(askShop).toHaveBeenCalledTimes(2);
        });
        expect(run).toHaveBeenCalledWith(
            expect.objectContaining({
                body: {
                    addressId: 'cuaddr_1',
                    seen: 'seen_1',
                    work: 'remove-address',
                },
            }),
        );
    });

    it('opens the window for an order of a guest', async () => {
        show();
        await press('account.claim');
        fireEvent.change(screen.getByLabelText('account.fields.order'), {
            target: { value: '1042' },
        });
        await press('account.next');
        await waitFor(() => {
            expect(run).toHaveBeenCalledWith(
                expect.objectContaining({
                    address: '/admin/shop/customers/cus_1/orders',
                    body: { order: '1042' },
                }),
            );
        });
    });

    it('makes an account for a guest', async () => {
        show({ customerSince: null, kind: 'guest', signInWays: [] }, null);
        await press('account.make');
        await waitFor(() => {
            expect(run).toHaveBeenCalledWith(
                expect.objectContaining({ body: { work: 'account' } }),
            );
        });
    });
});
