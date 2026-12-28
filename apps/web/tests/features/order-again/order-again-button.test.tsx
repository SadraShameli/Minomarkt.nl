import { WithQuery } from '@minomarkt/web/tests/with-query';
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { PageOf } from '~/features/account/frame/page-owner';
import { OrderAgainButton, OrderAgainFromLink } from '~/features/order-again';

const { askAgainItems, orderAgain, push, replace } = vi.hoisted(() => ({
    askAgainItems: vi.fn(),
    orderAgain:
        vi.fn<
            (
                wish: { readonly key: string },
                seen: Promise<unknown>,
                owner: string | null,
            ) => Promise<boolean>
        >(),
    push: vi.fn(),
    replace: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    usePathname: () => '/account/bestellingen/',
    useRouter: () => ({ push, replace }),
}));
vi.mock('~/features/cart', () => ({
    useCart: () => ({ cartClient: { orderAgain } }),
}));
vi.mock('~/features/order-again/ask-again', () => ({ askAgainItems }));

const ORDER = { key: null, number: '1042' };

function show(children: ReactNode, owner: string | null = null) {
    return render(<PageOf customerId={owner}>{children}</PageOf>, {
        wrapper: WithQuery,
    });
}

const keys = (): string[] => orderAgain.mock.calls.map(([{ key }]) => key);

beforeEach(() => {
    askAgainItems.mockResolvedValue({ items: [] });
    orderAgain.mockResolvedValue(true);
});

afterEach(() => {
    vi.resetAllMocks();
    window.sessionStorage.clear();
});

it('goes to the cart before the shop answers, once for two presses', () => {
    orderAgain.mockReturnValue(new Promise(() => undefined));
    show(<OrderAgainButton order={ORDER}>Opnieuw</OrderAgainButton>, 'cus_1');
    const button = screen.getByRole('button', { name: 'Opnieuw' });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(push).toHaveBeenCalledExactlyOnceWith('/winkelmandje/', undefined);
    expect(orderAgain).toHaveBeenCalledOnce();
    expect(orderAgain.mock.lastCall?.[2]).toBe('cus_1');
});

it('asks for the dishes when a finger touches the button', async () => {
    show(<OrderAgainButton order={ORDER}>Opnieuw</OrderAgainButton>);
    fireEvent.pointerDown(screen.getByRole('button'));
    await waitFor(() => expect(askAgainItems).toHaveBeenCalledOnce());
    fireEvent.click(screen.getByRole('button'));
    await expect(orderAgain.mock.lastCall?.[1]).resolves.toEqual({ again: [] });
    expect(askAgainItems).toHaveBeenCalledOnce();
});

it('uses the same key until the shop answers, and then a new one', async () => {
    orderAgain.mockResolvedValueOnce(false);
    show(<OrderAgainButton order={ORDER}>Opnieuw</OrderAgainButton>);
    for (let press = 0; press < 3; press += 1) {
        await act(async () => {
            fireEvent.click(screen.getByRole('button'));
        });
    }
    const [first, second, third] = keys();
    expect(second).toBe(first);
    expect(third).not.toBe(first);
});

it('takes the place of the link, so Back does not order again', async () => {
    show(<OrderAgainFromLink order={ORDER} />);
    await waitFor(() => expect(orderAgain).toHaveBeenCalledOnce());
    expect(replace).toHaveBeenCalledExactlyOnceWith(
        '/winkelmandje/',
        undefined,
    );
    expect(push).not.toHaveBeenCalled();
});

it('knows a link that is loaded again before the answer', async () => {
    orderAgain.mockReturnValueOnce(new Promise(() => undefined));
    show(<OrderAgainFromLink order={ORDER} />).unmount();
    show(<OrderAgainFromLink order={ORDER} />).unmount();
    await waitFor(() =>
        expect(
            window.sessionStorage.getItem('mino-order-again-1042'),
        ).toBeNull(),
    );
    show(<OrderAgainFromLink order={ORDER} />);
    await waitFor(() => expect(orderAgain).toHaveBeenCalledTimes(3));
    const [first, second, later] = keys();
    expect(second).toBe(first);
    expect(later).not.toBe(first);
});
