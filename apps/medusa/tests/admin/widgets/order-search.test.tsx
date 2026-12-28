import { showInDashboard } from '@minomarkt/medusa/tests/admin/components/orders/pretend-dashboard';
import { submitFormOf } from '@minomarkt/medusa/tests/admin/submit-form-of';
import { inventShort } from '@minomarkt/medusa/tests/telegram/invent-short';
import { OrderState, PayState } from '@minomarkt/shared/values/order';
import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import OrderSearch from '~/admin/widgets/order-search';

const { staff } = vi.hoisted(() => ({
    staff: { isOwner: true, isPending: false },
}));

vi.mock('react-i18next', () => {
    const t = (key: string, values: Record<string, unknown> = {}) =>
        [key, ...Object.values(values)].join(' ');
    return { useTranslation: () => ({ t }) };
});

vi.mock('~/admin/components/access/use-staff', () => ({
    useStaff: () => staff,
}));

const ask = vi.fn();

let known: QueryClient | null = null;

function client(): QueryClient {
    if (known === null) {
        throw new Error('The list is not shown yet');
    }
    return known;
}

function Place() {
    known = useQueryClient();
    return <p data-testid="place">{useLocation().search}</p>;
}

function show(address = '/orders'): void {
    showInDashboard(
        <>
            <OrderSearch />
            <Place />
        </>,
        address,
    );
}

function lastQuestion(): Record<string, string> {
    const address = String(ask.mock.calls.at(-1)?.[0]);
    const { searchParams } = new URL(address, 'https://shop.example.test');
    return Object.fromEntries(searchParams);
}

beforeEach(() => {
    vi.resetAllMocks();
    staff.isOwner = true;
    vi.stubGlobal('fetch', ask);
    ask.mockImplementation(async () =>
        Response.json({
            orders: [
                inventShort(1042, undefined, { state: OrderState.Ready }),
                inventShort(1043),
            ],
            page: 1,
            perPage: 20,
            total: 41,
        }),
    );
});

describe('the list of orders', () => {
    it('shows our own states and links to the order', async () => {
        show();
        const link = await screen.findByRole('link', {
            name: 'card.open 1042',
        });
        expect(link.getAttribute('href')).toBe('/orders/order_1042');
        expect(screen.getAllByText('states.ready')).not.toHaveLength(0);
        expect(screen.getAllByText('payStates.to_pay')).toHaveLength(2);
    });

    it('never calls an order paid while an amount is open', async () => {
        ask.mockImplementation(async () =>
            Response.json({
                orders: [
                    inventShort(1042, undefined, {
                        payState: PayState.Paid,
                        toCollectCents: 340,
                    }),
                ],
                page: 1,
                perPage: 20,
                total: 1,
            }),
        );
        show();
        const row = (
            await screen.findByRole('link', { name: 'card.open 1042' })
        ).closest('tr');
        expect(row?.textContent).toMatch(/board\.toCollect .*3,40/);
        expect(row?.textContent).not.toContain('payStates.paid');
    });

    it('asks what stands in the address, and nothing else', async () => {
        show('/orders?words=0612&state=ready&page=2&offset=40');
        await screen.findByRole('link', { name: 'card.open 1042' });
        expect(lastQuestion()).toEqual({
            page: '2',
            state: 'ready',
            words: '0612',
        });
    });

    it('searches after Enter and starts at the first page', async () => {
        show('/orders?page=2&state=ready');
        const field = await screen.findByLabelText('search.words');
        fireEvent.change(field, { target: { value: 'Anna' } });
        expect(lastQuestion()).not.toHaveProperty('words');
        submitFormOf(field);
        await waitFor(() =>
            expect(lastQuestion()).toEqual({ state: 'ready', words: 'Anna' }),
        );
        expect(screen.getByTestId('place').textContent).toBe(
            '?state=ready&words=Anna',
        );
        fireEvent.click(screen.getByRole('button', { name: 'search.clear' }));
        await waitFor(() =>
            expect(screen.getByTestId('place').textContent).toBe(''),
        );
        expect(
            screen.getByLabelText<HTMLInputElement>('search.words').value,
        ).toBe('');
    });

    it('offers the steps for the ticked orders', async () => {
        show();
        fireEvent.click(
            await screen.findByRole('checkbox', {
                name: 'board.choose 1042',
            }),
        );
        expect(await screen.findByText('board.chosen 1')).toBeTruthy();
        expect(
            screen.getByRole('button', { name: /several\.handOver/ }),
        ).toBeTruthy();
    });

    it('keeps the download for the owner', async () => {
        staff.isOwner = false;
        show();
        await screen.findByRole('link', { name: 'card.open 1042' });
        expect(screen.queryByText('search.download')).toBeNull();
    });

    it('keeps the table when a next reading fails', async () => {
        show();
        await screen.findByRole('link', { name: 'card.open 1042' });
        ask.mockRejectedValue(new TypeError('no network'));
        await client().refetchQueries();
        expect(await screen.findByText(/^old\.text/)).toBeTruthy();
        expect(
            screen.getByRole('link', { name: 'card.open 1042' }),
        ).toBeTruthy();
    });

    it.each([
        [OrderState.Ready, 10_000],
        [OrderState.PickedUp, 60_000],
    ])('asks again for %s every %i ms', async (state, everyMs) => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        ask.mockImplementation(async () =>
            Response.json({
                orders: [inventShort(1042, undefined, { state })],
                page: 1,
                perPage: 20,
                total: 1,
            }),
        );
        show();
        await screen.findByRole('link', { name: 'card.open 1042' });
        ask.mockClear();
        await vi.advanceTimersByTimeAsync(everyMs - 2000);
        expect(ask).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(3000);
        expect(ask).toHaveBeenCalledTimes(1);
        vi.useRealTimers();
    });
});
