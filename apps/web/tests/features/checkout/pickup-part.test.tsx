import { ProblemCode } from '@minomarkt/shared/problems';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import type { PickupForCart } from '@minomarkt/shared/shapes/checkout';
import {
    act,
    fireEvent,
    render,
    renderHook,
    screen,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useFreshTimes } from '~/features/checkout/fresh-times';
import { PickupPart } from '~/features/checkout/pickup-part';

import { EXAMPLE_PICKUP, TODAY, TOMORROW } from './example-pickup';

const { readTimes } = vi.hoisted(() => ({ readTimes: vi.fn() }));

vi.mock('~/features/checkout/actions', () => ({ readTimes }));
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
    readTimes.mockReset().mockResolvedValue(NOTHING_LEFT);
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

describe('useFreshTimes', () => {
    it('reads the times again after a minute', async () => {
        vi.useFakeTimers();
        const { result } = renderHook(() => useFreshTimes(EXAMPLE_PICKUP));
        await act(() => vi.advanceTimersByTimeAsync(59_999));
        expect(readTimes).not.toHaveBeenCalled();
        await act(() => vi.advanceTimersByTimeAsync(1));
        expect(readTimes).toHaveBeenCalledOnce();
        expect(result.current.pickup).toEqual(NOTHING_LEFT);
    });

    it('keeps the times when the reading is refused', async () => {
        readTimes.mockResolvedValue({
            code: ProblemCode.TooManyAttempts,
            values: {},
        });
        const { result } = renderHook(() => useFreshTimes(EXAMPLE_PICKUP));
        await act(() => result.current.readAgain());
        expect(result.current.pickup).toEqual(EXAMPLE_PICKUP);
    });

    it('reads when the page comes back', async () => {
        const { result } = renderHook(() => useFreshTimes(EXAMPLE_PICKUP));
        await act(async () => {
            document.dispatchEvent(new Event('visibilitychange'));
        });
        expect(result.current.pickup).toEqual(NOTHING_LEFT);
    });
});
