import { amountText } from '@minomarkt/shared/amounts';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GuestPoints, MemberPoints } from '~/features/cart/page/points-summary';

const { change } = vi.hoisted(() => ({ change: vi.fn() }));

vi.mock('~/features/cart/cart-provider', () => ({
    useCart: () => ({ isWaiting: false, cartClient: { change } }),
}));

type Points = NonNullable<CartView['points']>;

const NOTHING: Points = {
    balance: 0,
    earned: 0,
    earnedCents: 0,
    needed: 0,
    neededForCents: 0,
    signedIn: true,
    spendable: 0,
    spendableCents: 0,
    spent: 0,
};

function textOf(points: Partial<Points> | null): string {
    const cart = { points: points && { ...NOTHING, ...points } };
    const { container } = render(
        <>
            <MemberPoints cart={cart} />
            <GuestPoints cart={cart} />
        </>,
    );
    return container.textContent.replaceAll('\u00A0', ' ');
}

const euros = (cents: number) => amountText(cents).replaceAll('\u00A0', ' ');

afterEach(() => {
    vi.resetAllMocks();
});

describe('the points in the overview', () => {
    it('is not there without the programme', () => {
        expect(textOf(null)).toBe('');
    });

    it.each([
        [
            18,
            `Met een account spaar je 18 Mino Punten (${euros(90)}) met deze bestelling.`,
        ],
        [
            1,
            `Met een account spaar je 1 Mino Punt (${euros(90)}) met deze bestelling.`,
        ],
        [0, 'Met een account spaar je Mino Punten bij elke bestelling.'],
    ])('tells a guest about %i points', (earned, text) => {
        expect(textOf({ earned, earnedCents: 90, signedIn: false })).toContain(
            text,
        );
        expect(
            screen
                .getByRole('link', { name: 'Inloggen of account aanmaken' })
                .getAttribute('href'),
        ).toBe('/account/');
    });

    it.each([
        [12, `Nog 12 punten tot ${euros(250)} korting`],
        [1, `Nog 1 punt tot ${euros(250)} korting`],
    ])('says that a member needs %i more', (needed, text) => {
        const shown = textOf({
            balance: 50 - needed,
            earned: 18,
            earnedCents: 90,
            needed,
            neededForCents: 250,
        });
        expect(shown).toContain(
            `Met deze bestelling spaar je 18 Mino Punten (${euros(90)}).`,
        );
        expect(shown).toContain(text);
        expect(
            screen.getByRole('progressbar').getAttribute('aria-valuetext'),
        ).toBe(`${50 - needed} van 50 punten`);
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('lets a member spend the points', async () => {
        change.mockResolvedValue({});
        const shown = textOf({
            balance: 80,
            spendable: 80,
            spendableCents: 400,
        });
        expect(shown).toContain(
            `Je hebt 80 Mino Punten. Wissel ze in voor ${euros(400)} korting.`,
        );
        await act(async () => {
            fireEvent.click(
                screen.getByRole('button', { name: 'Punten inwisselen' }),
            );
            await Promise.resolve();
        });
        expect(change).toHaveBeenCalledWith({
            kind: 'set_points',
            points: 80,
        });
    });

    it('speaks of one point as one', () => {
        expect(
            textOf({ balance: 1, spendable: 1, spendableCents: 5 }),
        ).toContain(
            `Je hebt 1 Mino Punt. Wissel het in voor ${euros(5)} korting.`,
        );
    });

    it('asks nothing more after spending', () => {
        textOf({
            balance: 80,
            earned: 10,
            earnedCents: 50,
            spendable: 80,
            spendableCents: 400,
            spent: 80,
        });
        expect(screen.queryByRole('button')).toBeNull();
    });
});
