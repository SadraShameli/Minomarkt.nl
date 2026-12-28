import { WithQuery } from '@minomarkt/web/tests/with-query';
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { useSyncExternalStore } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ShownList } from '~/features/account/list/shown-list';
import { OwnOrders } from '~/features/account/orders/own-orders';
import type { ShownOrders } from '~/features/account/orders/shown-orders';
import { HandedOver } from '~/lib/query/handed-over';
import { queryKeys } from '~/lib/query/query-keys';

const { askOrders, search } = vi.hoisted(() => ({
    askOrders: vi.fn(),
    search: { listeners: new Set<() => void>() },
}));

vi.mock('next/navigation', () => ({
    usePathname: () => '/account/bestellingen/',
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
    useSearchParams: () => {
        const text = useSyncExternalStore(
            (tell) => {
                search.listeners.add(tell);
                return () => search.listeners.delete(tell);
            },
            () => window.location.search,
        );
        return new URLSearchParams(text);
    },
}));
vi.mock('~/features/account/orders/ask-orders', () => ({ askOrders }));
vi.mock('~/features/account/orders/order-card', () => ({
    OrderCard: ({ order }: { readonly order: { readonly number: string } }) => (
        <li>Bestelling {order.number}</li>
    ),
}));

const ADDRESS = '/account/bestellingen/';
const MADE_BY_SERVER = 'Zoals de server het maakte';
const TEXTS = {
    kind: 'Soort',
    noneFound: 'Geen bestellingen gevonden',
    pages: 'Bladzijden',
    pickup: 'Afhalen',
    search: 'Zoek',
};

function listOf(page: number, changes: Partial<ShownList> = {}): ShownList {
    return {
        advice: '',
        choices: [],
        clearLabel: 'Wis',
        count: '2 bestellingen',
        hasNone: false,
        isFiltered: false,
        page,
        pageAddresses: [ADDRESS, `${ADDRESS}?pagina=2`],
        word: '',
        ...changes,
    };
}

function ordersOn(page: number, number: string): ShownOrders {
    return {
        list: listOf(page),
        orders: [{ number }] as unknown as ShownOrders['orders'],
    };
}

function show(first: ShownOrders | null): void {
    render(
        <WithQuery>
            <HandedOver
                answers={
                    first === null
                        ? []
                        : [
                              {
                                  answer: first,
                                  queryKey: queryKeys.orderList(
                                      'cus_1',
                                      'nl',
                                      '',
                                  ),
                              },
                          ]
                }
                visit="one"
            >
                <OwnOrders
                    empty={<p>Nog geen bestellingen</p>}
                    fault={<p role="alert">Er ging iets mis</p>}
                    owner="cus_1"
                    texts={TEXTS}
                >
                    <p>{MADE_BY_SERVER}</p>
                </OwnOrders>
            </HandedOver>
        </WithQuery>,
    );
}

async function turnTo(page: string): Promise<void> {
    await act(async () => {
        fireEvent.click(screen.getByRole('link', { name: page }));
    });
    act(() => {
        search.listeners.forEach((tell) => tell());
    });
    await act(async () => vi.dynamicImportSettled());
}

beforeEach(() => {
    HTMLElement.prototype.scrollIntoView = vi.fn();
    window.history.replaceState(null, '', ADDRESS);
    askOrders.mockResolvedValue(ordersOn(1, '1001'));
});

afterEach(() => {
    vi.resetAllMocks();
});

describe('a list of the account', () => {
    it('keeps the page that stands there until the next one came', async () => {
        const next = Promise.withResolvers<ShownOrders>();
        askOrders.mockImplementation((_owner, question: string) =>
            question === ''
                ? Promise.resolve(ordersOn(1, '1001'))
                : next.promise,
        );
        show(ordersOn(1, '1001'));
        await turnTo('Bladzijde 2');

        expect(window.location.search).toBe('?pagina=2');
        expect(screen.getByText(MADE_BY_SERVER)).toBeDefined();

        await act(async () => {
            next.resolve(ordersOn(2, '1002'));
            await next.promise;
        });
        await screen.findByText('Bestelling 1002');
        expect(askOrders).toHaveBeenCalledWith(
            'cus_1',
            '?pagina=2',
            expect.anything(),
        );
    });

    it('goes back to the page that works when the next one fails', async () => {
        askOrders.mockImplementation((_owner, question: string) =>
            question === ''
                ? Promise.resolve(ordersOn(1, '1001'))
                : Promise.reject(new Error('The site got status 503.')),
        );
        show(ordersOn(1, '1001'));
        await turnTo('Bladzijde 2');

        await waitFor(() => expect(window.location.search).toBe(''));
        expect(screen.getByText(MADE_BY_SERVER)).toBeDefined();
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('says so when there was no list yet, and shows it after all', async () => {
        show(null);
        expect(screen.getByRole('alert')).toBeDefined();
        await screen.findByText('Bestelling 1001');
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('is empty without a search when there is nothing at all', () => {
        show({ list: listOf(1, { hasNone: true }), orders: [] });
        expect(screen.getByText('Nog geen bestellingen')).toBeDefined();
        expect(screen.queryByRole('search')).toBeNull();
    });
});
