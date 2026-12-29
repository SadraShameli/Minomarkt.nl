import { ProblemCode } from '@minomarkt/shared/problems';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import type { PickupForCart } from '@minomarkt/shared/shapes/checkout';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import {
    act,
    fireEvent,
    render,
    renderHook,
    screen,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useFreshCheckout } from '~/features/checkout/fresh-times';
import { PickupPart } from '~/features/checkout/pickup-part';

import { EXAMPLE_PICKUP, TODAY, TOMORROW } from './example-pickup';

const { askCheckoutNow } = vi.hoisted(() => ({ askCheckoutNow: vi.fn() }));

vi.mock('~/features/checkout/ask-checkout', () => ({ askCheckoutNow }));
vi.mock('~/features/cart', () => ({
    useCart: () => ({
        cartClient: { follow: (ask: () => Promise<unknown>) => ask() },
    }),
}));
vi.mock('~/features/checkout/checkout-parts', () => ({
    CheckoutSection: ({ children }: { children: ReactNode }) => children,
}));

const FIRST = { day: TODAY, end: '18:30', start: '18:15' };
const NOTHING_LEFT: PickupForCart = {
    days: [],
    held: null,
    problem: { code: ProblemCode.NoTimeLeft, values: {} },
    start: null,
};
const onChoose = vi.fn();

function show(
    pickup: PickupForCart = EXAMPLE_PICKUP,
    chosen: ChosenTime | null = FIRST,
    preorder: { day: string; orderUntil: string } | null = null,
    timeBefore: ChosenTime | null = null,
): void {
    render(
        <PickupPart
            chosen={chosen}
            contactUrl="/bezoek/"
            note={{}}
            noteFault={null}
            onChoose={onChoose}
            pickup={pickup}
            preorder={preorder}
            timeBefore={timeBefore}
            timeFault={null}
        />,
    );
}

beforeEach(() => {
    onChoose.mockReset();
    askCheckoutNow.mockReset().mockResolvedValue({
        cart: { kept: null, problem: null },
        closed: null,
        pickup: NOTHING_LEFT,
    });
});

afterEach(() => {
    vi.useRealTimers();
});

describe('PickupPart', () => {
    it('shows a full time that cannot be chosen', () => {
        show();
        expect(
            screen.getByRole<HTMLOptionElement>('option', {
                name: '18:00–18:15 (vol)',
            }).disabled,
        ).toBe(true);
        expect(screen.getByRole<HTMLSelectElement>('combobox').value).toBe(
            '18:15',
        );
    });

    it('names the days in full and goes to another day', () => {
        show();
        fireEvent.click(
            screen.getByRole('radio', { name: 'donderdag 14 januari' }),
        );
        expect(onChoose).toHaveBeenCalledWith({
            day: TOMORROW,
            end: '18:15',
            start: '18:00',
        });
    });

    it('says calmly that the shop moved its own time', () => {
        show(EXAMPLE_PICKUP, FIRST, null, {
            day: TODAY,
            end: '18:15',
            start: '18:00',
        });
        expect(screen.getByRole('status').textContent).toContain(
            'Afhalen om 18:00–18:15 kan niet meer.',
        );
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('names a time that is gone', () => {
        show(EXAMPLE_PICKUP, { day: TODAY, end: '18:15', start: '18:00' });
        expect(screen.getByRole('alert').textContent).toContain(
            'Je afhaalmoment van 18:00–18:15 is niet meer beschikbaar.',
        );
        expect(screen.getByRole<HTMLSelectElement>('combobox').value).toBe('');
    });

    it('gives the reason of the only day', () => {
        const [today] = EXAMPLE_PICKUP.days;
        show({ ...EXAMPLE_PICKUP, days: today ? [today] : [] }, FIRST, {
            day: TODAY,
            orderUntil: '2027-01-12T20:00:00Z',
        });
        expect(screen.getAllByRole('radio')).toHaveLength(1);
        expect(
            screen.getByText(/Je bestelling bevat een voorbestelling/),
        ).toBeTruthy();
    });

    it('gives the reason with two preorder days', () => {
        show(
            {
                ...NOTHING_LEFT,
                problem: {
                    code: ProblemCode.PreorderOtherDay,
                    values: {
                        day: TOMORROW,
                        dish: { id: 'dish', name: 'Lamsbout' },
                    },
                },
            },
            null,
        );
        expect(
            screen.getByText(/Plaats per afhaaldag een aparte bestelling/),
        ).toBeTruthy();
        expect(screen.queryByRole('radio')).toBeNull();
    });

    it('goes to contact when no time is left', () => {
        show(NOTHING_LEFT, null);
        expect(
            screen
                .getByRole('link', { name: 'Neem contact met ons op.' })
                .getAttribute('href'),
        ).toBe('/bezoek/');
        expect(screen.getByLabelText('Opmerkingen')).toBeTruthy();
    });
});

describe('useFreshCheckout', () => {
    const open = (isSending = false) =>
        renderHook(
            () =>
                useFreshCheckout(EXAMPLE_PICKUP, { isSending, owner: 'cus_1' }),
            { wrapper: WithQuery },
        );

    const passMinute = () => act(() => vi.advanceTimersByTimeAsync(60_000));

    beforeEach(() => {
        vi.useFakeTimers();
    });

    it('renews times, cart and closing every minute', async () => {
        const { result } = open();
        await act(() => vi.advanceTimersByTimeAsync(0));
        askCheckoutNow.mockClear();
        const closed = { reopensAt: null };
        askCheckoutNow.mockResolvedValue({
            cart: { kept: null, problem: null },
            closed,
            pickup: EXAMPLE_PICKUP,
        });
        await passMinute();
        await act(() => vi.advanceTimersToNextTimerAsync());
        expect(askCheckoutNow).toHaveBeenCalledOnce();
        expect(askCheckoutNow.mock.lastCall?.[0]).toBe('cus_1');
        expect(result.current.closed).toEqual(closed);
        expect(result.current.pickup).toEqual(EXAMPLE_PICKUP);
    });

    it('keeps the times when the reading is refused', async () => {
        askCheckoutNow.mockRejectedValue(new Error('status 429'));
        const { result } = open();
        await act(async () => {
            const reading = result.current.readAgain();
            await vi.advanceTimersByTimeAsync(0);
            await reading;
        });
        expect(result.current.pickup).toEqual(EXAMPLE_PICKUP);
    });

    it('asks nothing by itself while the order is sent', async () => {
        open(true);
        await passMinute();
        expect(askCheckoutNow).not.toHaveBeenCalled();
    });
});
