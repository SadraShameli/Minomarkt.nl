import { amountText } from '@minomarkt/shared/amounts';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AmountLines } from '~/features/cart/page/amount-lines';

import { EXAMPLE_CART } from '@minomarkt/web/tests/features/checkout/example-cart';

vi.mock('~/features/cart/cart-provider', () => ({
    useCart: () => ({ changesDishes: false, isWaiting: false }),
}));

type Amounts = CartView['amounts'];

function amountsWith(
    total: Partial<Amounts['total']>,
    changes: Partial<Amounts> = {},
): Amounts {
    const { amounts } = EXAMPLE_CART;
    return {
        ...amounts,
        ...changes,
        total: { ...amounts.total, ...total },
    };
}

const PARTS_TOGETHER: CartView = {
    ...EXAMPLE_CART,
    amounts: amountsWith(
        {
            couponCents: 270,
            grossCents: 3200,
            netCents: 2130,
            packageCents: 300,
            pointsCents: 500,
        },
        {
            depositCents: 200,
            goodsCents: 3000,
            lines: [
                {
                    baseCents: 200,
                    couponCents: 0,
                    coupons: [],
                    grossCents: 200,
                    lineId: 'line_1',
                    netCents: 200,
                    packageCents: 0,
                    part: 'deposit',
                    pieces: 1,
                    pointsCents: 0,
                    vatCents: 0,
                    vatRate: 0,
                },
            ],
        },
    ),
    coupons: [
        { code: 'zomer10', pieces: 2, savingCents: 270, welcome: false },
    ],
};

function rows(container: HTMLElement): string[] {
    return [...container.querySelectorAll('dl > div')].map(
        (row) =>
            `${row.querySelector('dt')?.textContent}: ${row.querySelector('dd')?.textContent}`,
    );
}

describe('AmountLines', () => {
    it('shows lines that add up to the total', () => {
        const { container } = render(<AmountLines cart={PARTS_TOGETHER} />);
        expect(rows(container)).toEqual([
            `Subtotaal: ${amountText(2700)}`,
            `Statiegeld: ${amountText(200)}`,
            `Kortingscode ZOMER10 voor 2 producten: -${amountText(270)}`,
            `Mino Punten: -${amountText(500)}`,
            `Totaal: ${amountText(2130)}`,
        ]);
        expect(2700 + 200 - 270 - 500).toBe(2130);
    });

    it('leaves out what is not there', () => {
        const { container } = render(
            <AmountLines cart={EXAMPLE_CART} />,
        );
        expect(rows(container)).toEqual([
            `Subtotaal: ${amountText(0)}`,
            `Totaal: ${amountText(0)}`,
        ]);
    });

    it('says that the deposit is inside the price', () => {
        const { container } = render(
            <AmountLines
                cart={{
                    ...PARTS_TOGETHER,
                    amounts: { ...PARTS_TOGETHER.amounts, lines: [] },
                }}
            />,
        );
        expect(rows(container)[1]).toBe(
            `waarvan statiegeld: ${amountText(200)}`,
        );
    });
});
