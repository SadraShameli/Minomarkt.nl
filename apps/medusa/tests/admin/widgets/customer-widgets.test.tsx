import type { AdminCustomer } from '@medusajs/framework/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ComponentType } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import CustomerAllergens from '~/admin/widgets/customer-allergens';
import CustomerContact from '~/admin/widgets/customer-contact';
import CustomerDishes from '~/admin/widgets/customer-dishes';
import CustomerMessages from '~/admin/widgets/customer-messages';
import CustomerOrders from '~/admin/widgets/customer-orders';
import CustomerPoints from '~/admin/widgets/customer-points';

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

const PAGE = {
    account: {
        addresses: [],
        allergens: { agreedAt: null, names: [] as string[] },
        messages: { newsletter: OFF, reminder: OFF, reviewRequest: OFF },
        refusedMeasuring: false,
        savedDishes: [] as { id: string; name: string }[],
    },
    orders: { orders: [], total: 0 },
    person: {
        blockedAddress: null as { at: string; reason: string } | null,
        contact: {
            email: 'noor@example.test',
            firstName: 'Noor',
            lastName: 'Verzonnen',
            phone: '',
        },
        customerId: 'cus_1',
        customerSince: null,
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
        signInWays: [],
    },
    points: { entries: [], total: 0, waiting: [] },
};

function show(Widget: ComponentType<{ data: AdminCustomer }>, answer: unknown) {
    askShop.mockResolvedValue(answer);
    render(
        <QueryClientProvider
            client={
                new QueryClient({
                    defaultOptions: { queries: { retry: false } },
                })
            }
        >
            <MemoryRouter>
                <Widget data={{ id: 'cus_1' } as AdminCustomer} />
            </MemoryRouter>
        </QueryClientProvider>,
    );
}

function found(changes: object = {}) {
    return { answer: { ...PAGE, ...changes }, isDone: true };
}

beforeEach(() => {
    vi.clearAllMocks();
    staff.isOwner = true;
});

describe.each([
    ['orders', CustomerOrders, 'orders.empty'],
    ['points', CustomerPoints, 'points.empty'],
    ['dishes', CustomerDishes, 'dishes.empty'],
    ['allergens', CustomerAllergens, 'allergens.empty'],
    ['messages', CustomerMessages, 'messages.kinds.newsletter'],
])('the block with %s', (_, Widget, empty) => {
    it('waits, and then shows that it is empty', async () => {
        show(Widget, found());
        expect(screen.getByText('reading.wait')).toBeTruthy();
        expect(await screen.findByText(empty)).toBeTruthy();
    });

    it('can be read again after a fault', async () => {
        show(Widget, { isDone: false, problem: null });
        fireEvent.click(
            await screen.findByRole('button', { name: 'reading.retry' }),
        );
        await waitFor(() => {
            expect(askShop).toHaveBeenCalledTimes(2);
        });
    });
});

describe('contact', () => {
    it('says which part is not filled in', async () => {
        show(CustomerContact, found());
        expect(await screen.findByText('Noor Verzonnen')).toBeTruthy();
        expect(screen.getByText('noor@example.test')).toBeTruthy();
        expect(screen.getByText('people.notGiven')).toBeTruthy();
    });
});

describe('points', () => {
    it('explain a negative balance', async () => {
        show(
            CustomerPoints,
            found({
                person: {
                    ...PAGE.person,
                    points: { ...PAGE.person.points, balance: -20 },
                },
            }),
        );
        expect(await screen.findByText(/points\.negative/)).toBeTruthy();
    });

    it('say it when the next expiry is unknown', async () => {
        show(
            CustomerPoints,
            found({ person: { ...PAGE.person, expiryIsUnknown: true } }),
        );
        expect(await screen.findByText('points.expiryUnknown')).toBeTruthy();
    });
});

describe('a blocked address', () => {
    const blocked = found({
        person: {
            ...PAGE.person,
            blockedAddress: {
                at: '2027-01-09T12:00:00.000Z',
                reason: 'complaint',
            },
        },
    });

    it('is released by the owner', async () => {
        run.mockResolvedValue({
            answer: { released: 'released' },
            isDone: true,
        });
        show(CustomerMessages, blocked);
        fireEvent.click(
            await screen.findByRole('button', { name: 'blocked.release' }),
        );
        await waitFor(() => {
            expect(run).toHaveBeenCalledWith(
                expect.objectContaining({
                    address: '/admin/shop/customers/cus_1',
                    body: { work: 'release-address' },
                }),
            );
        });
    });

    it('has no button for staff', async () => {
        staff.isOwner = false;
        show(CustomerMessages, blocked);
        expect(await screen.findByText('blocked.title')).toBeTruthy();
        expect(screen.queryByRole('button')).toBeNull();
    });
});
