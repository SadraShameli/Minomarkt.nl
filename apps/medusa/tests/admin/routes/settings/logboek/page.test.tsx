import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import LogPage from '~/admin/routes/settings/logboek/page';

vi.mock('~/admin/components/access/use-staff', () => ({
    useStaff: () => ({ isOwner: true, isPending: false }),
}));

const ask = vi.fn();
const LINE = {
    action: 'person.view',
    channel: 'dashboard',
    details: { screen: 'customer' },
    id: 'log_1',
    order: { id: 'order_1', number: '101' },
    person: { id: 'staff_1', name: 'Invented Person' },
    result: 'refused',
    role: 'staff',
    subject: 'order_1',
    time: '2030-01-09T12:00:00.000Z',
};

function asked(): string[] {
    return ask.mock.calls
        .map(([address]) => String(address))
        .filter((address) => address.startsWith('/admin/shop/log?'));
}

function show(address: string) {
    render(
        <QueryClientProvider
            client={
                new QueryClient({
                    defaultOptions: { queries: { retry: false } },
                })
            }
        >
            <MemoryRouter initialEntries={[address]}>
                <LogPage />
            </MemoryRouter>
        </QueryClientProvider>,
    );
}

beforeEach(() => {
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockReturnValue();
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:invented');
    vi.stubGlobal('fetch', ask);
    ask.mockImplementation(async (address: string) =>
        Response.json(
            address.startsWith('/admin/shop/log')
                ? { lines: [LINE], perPage: 50, total: 120 }
                : { staff: [] },
        ),
    );
});

afterEach(() => {
    cleanup();
    vi.resetAllMocks();
    vi.unstubAllGlobals();
});

describe('the page of the log', () => {
    it('reads with the filters of its address', async () => {
        show('/settings/logboek?result=refused&action=person.view&page=2');
        await screen.findByText('Invented Person');
        expect(asked()).toEqual([
            '/admin/shop/log?result=refused&action=person.view&page=2',
        ]);
    });

    it('downloads with the same filters, from the first line', async () => {
        show('/settings/logboek?result=refused&action=person.view&page=2');
        fireEvent.click(screen.getByRole('button', { name: 'log.download' }));
        await waitFor(() =>
            expect(ask).toHaveBeenCalledWith(
                '/admin/shop/log/file?result=refused&action=person.view',
                expect.anything(),
            ),
        );
    });

    it('starts at the first page after another filter', async () => {
        show('/settings/logboek?page=2');
        await screen.findByText('Invented Person');
        fireEvent.change(screen.getByLabelText('log.filters.order'), {
            target: { value: '101' },
        });
        await waitFor(() =>
            expect(asked().at(-1)).toBe('/admin/shop/log?order=101'),
        );
    });

    it('opens the order and the details of a line', async () => {
        show('/settings/logboek');
        expect((await screen.findByText('#101')).getAttribute('href')).toBe(
            '/orders/order_1',
        );
        fireEvent.click(screen.getByRole('button', { name: 'log.open' }));
        expect(screen.getByText('customer')).toBeTruthy();
    });
});
