import { DishUnit } from '@minomarkt/shared/values/catalogue';
import { DepositMode } from '@minomarkt/shared/values/order';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
    DishPrice,
    depositText,
    type PricedDish,
} from '~/features/menu/dish-price';

const DISH: PricedDish = {
    depositCents: 0,
    offer: null,
    priceCents: 950,
    priceFrom: false,
    unit: DishUnit.Piece,
};

function textOf(
    dish: Partial<PricedDish>,
    others: { depositMode?: DepositMode; pieces?: number; showsUnit?: boolean } = {},
): string {
    const { container } = render(
        <DishPrice
            depositMode={DepositMode.Off}
            dish={{ ...DISH, ...dish }}
            {...others}
        />,
    );
    return (container.textContent ?? '')
        .replaceAll('\u00A0', ' ')
        .replaceAll(/\s+/g, ' ')
        .trim();
}

describe('DishPrice', () => {
    it('writes cents as euros', () => {
        expect(textOf({})).toBe('€ 9,50');
    });

    it('says "vanaf" when the price depends on a choice', () => {
        expect(textOf({ priceFrom: true })).toBe('vanaf € 9,50');
    });

    it('shows an offer with the old price for a screen reader', () => {
        const offer = { endsAt: null, priceCents: 800, wasCents: 950 };

        expect(textOf({ offer })).toBe(
            'Oorspronkelijke prijs: € 9,50 € 8,00',
        );
    });

    it('leaves the old price out when it may not be shown', () => {
        const offer = { endsAt: null, priceCents: 800, wasCents: null };

        expect(textOf({ offer })).toBe('€ 8,00');
    });

    it('counts the pieces and names the unit', () => {
        expect(
            textOf({ unit: DishUnit.Kilo }, { pieces: 3, showsUnit: true }),
        ).toBe('€ 28,50 per kilo');
    });

    it('shows nothing without a price', () => {
        expect(textOf({ priceCents: null })).toBe('');
    });

    it('names the deposit as the setting says', () => {
        expect(depositText(15, DepositMode.Separate)).toMatch(
            /^\+ €\s0,15 statiegeld$/,
        );
        expect(depositText(15, DepositMode.Included)).toMatch(
            /^incl\. €\s0,15 statiegeld$/,
        );
        expect(depositText(15, DepositMode.Off)).toBeNull();
        expect(depositText(0, DepositMode.Separate)).toBeNull();
    });
});
