import type { OwnOrders, OwnPoints } from '@minomarkt/shared/shapes/account';
import { DepositMode } from '@minomarkt/shared/values/order';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { OrderList } from '~/features/account/orders/order-list';
import { PointsPage } from '~/features/account/points/points-page';
import {
    SavedPage,
    SavedPageFault,
} from '~/features/account/saved/saved-page';

import { POINTS } from './points/points-settings';

const { replaceMessages } = vi.hoisted(() => ({ replaceMessages: vi.fn() }));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
}));
vi.mock('~/components/messages', async (load) => ({
    ...(await load<typeof import('~/components/messages')>()),
    replaceMessages,
}));
vi.mock('~/features/account/frame/actions', () => ({
    endSession: vi.fn(),
    signOut: vi.fn(),
}));
vi.mock('~/features/account/orders/order-card', () => ({
    OrderCard: ({ order }: { readonly order: { readonly number: number } }) => (
        <li>Bestelling {order.number}</li>
    ),
}));
vi.mock('~/features/account/points/points-table', () => ({
    PointsTable: () => <p>De regels van punten</p>,
}));
vi.mock('~/features/account/saved/saved-place', () => ({
    SavedPlace: ({ children }: { readonly children: ReactNode }) => children,
    SavedTiles: () => <p>De bewaarde gerechten</p>,
}));

const ORDERS = {
    orders: [{ number: 1234 }],
    perKind: {},
    total: 1,
} as unknown as OwnOrders;

const OWN_POINTS: OwnPoints = {
    balance: 120,
    entries: [],
    nextExpiry: null,
    pending: 0,
    total: 0,
};

const RETRY = { name: 'Probeer opnieuw' } as const;

function orders(own: OwnOrders | null, page = 1) {
    return (
        <OrderList
            around={{} as Parameters<typeof OrderList>[0]['around']}
            own={own}
            question={{ kind: null, page, search: '' }}
            showsPoints
        />
    );
}

function points(own: OwnPoints | null) {
    return (
        <PointsPage
            balance={120}
            own={own}
            question={{ kind: 'earned', page: 1 }}
            settings={POINTS}
        />
    );
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe('a list of the account that cannot be read', () => {
    it('keeps the orders that were there, and says so', () => {
        const { rerender } = render(orders(ORDERS));
        expect(screen.getByText('Bestelling 1234')).toBeDefined();

        rerender(orders(null, 2));

        expect(screen.getByText('Bestelling 1234')).toBeDefined();
        expect(screen.queryByRole('link', RETRY)).toBeNull();
    });

    it('offers to try again when there were no orders yet', () => {
        render(orders(null, 2));
        expect(screen.getByRole('alert')).toBeDefined();
        expect(screen.getByRole('link', RETRY).getAttribute('href')).toContain(
            '2',
        );
        expect(replaceMessages).toHaveBeenLastCalledWith(
            expect.anything(),
            [expect.objectContaining({ kind: 'error' })],
        );
    });

    it('keeps the points, with the balance of the account', () => {
        const { rerender } = render(points(OWN_POINTS));
        expect(screen.getByText('Geen regels gevonden')).toBeDefined();

        rerender(points(null));

        expect(screen.getByText('Geen regels gevonden')).toBeDefined();
        expect(screen.queryByRole('link', RETRY)).toBeNull();
        expect(
            screen.getByRole('heading', { level: 1 }).textContent,
        ).toContain('120');
    });

    it('keeps the saved dishes', () => {
        const { rerender } = render(
            <SavedPage
                depositMode={DepositMode.Off}
                dishIds={['prod_1']}
                list={
                    {
                        choices: [],
                        dishes: [{ id: 'prod_1' }],
                        isEmpty: false,
                        pages: 1,
                        question: { kind: '', page: 1, word: '' },
                        total: 1,
                    } as unknown as Parameters<typeof SavedPage>[0]['list']
                }
                showsPoints
            />,
        );

        rerender(<SavedPageFault address="/account/" showsPoints />);

        expect(screen.getByText('De bewaarde gerechten')).toBeDefined();
        expect(screen.queryByRole('link', RETRY)).toBeNull();
    });
});
