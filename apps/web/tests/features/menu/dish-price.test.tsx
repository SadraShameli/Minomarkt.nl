import { DishUnit } from '@minomarkt/shared/values/catalogue';
import { DepositMode } from '@minomarkt/shared/values/order';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
    depositText,
    DishDiscount,
    DishPrice,
    DishSaving,
    type PricedDish,
} from '~/features/menu/dish-price';

const t = translatorIn('nl', 'common.price');

const DISH: PricedDish = {
    depositCents: 0,
    offer: null,
    priceCents: 950,
    priceFrom: false,
    requiredCents: 0,
    unit: DishUnit.Piece,
};

function textOf(
    dish: Partial<PricedDish>,
    others: {
        depositMode?: DepositMode;
        pieces?: number;
        showsUnit?: boolean;
    } = {},
): string {
    const { container } = render(
        <DishPrice
            depositMode={DepositMode.Off}
            dish={{ ...DISH, ...dish }}
            {...others}
        />,
    );
    return container.textContent
        .replaceAll('\u00A0', ' ')
        .replaceAll(/\s+/g, ' ')
        .trim();
}

describe('the badge of an offer', () => {
    const offer = { endsAt: null, priceCents: 765, wasCents: 850 };

    it('keeps the home slide price dark with the old price struck out', () => {
        const { container } = render(
            <DishPrice
                depositMode={DepositMode.Off}
                dish={{ ...DISH, offer }}
            />,
        );
        expect(container.querySelector('.text-primary-700')).toBeNull();
        const old = container.querySelector('del');
        expect(old?.textContent).toContain('€8,50');
        expect(container.textContent).toContain('€7,65');
    });

    it('names the saving, for every piece', () => {
        const { container } = render(
            <DishSaving dish={{ ...DISH, offer }} pieces={2} />,
        );
        expect(container.textContent).toBe('Je bespaart €1,70');
    });

    it('is a short percentage on a photo, never rounded up', () => {
        const { container } = render(
            <DishDiscount dish={{ ...DISH, offer, requiredCents: 100 }} />,
        );
        expect(container.textContent).toBe('−8%Je bespaart €0,85');
    });

    it('is not there without an old price that may be shown', () => {
        const hidden = { ...DISH, offer: { ...offer, wasCents: null } };
        const { container } = render(
            <>
                <DishSaving dish={hidden} />
                <DishDiscount dish={DISH} />
            </>,
        );
        expect(container.textContent).toBe('');
    });
});

describe('DishPrice', () => {
    it('writes cents as euros', () => {
        expect(textOf({})).toBe('€9,50');
    });

    it('says "vanaf" when the price depends on a choice', () => {
        expect(textOf({ priceFrom: true })).toBe('vanaf €9,50');
    });

    it('counts a required choice that costs money', () => {
        const offer = { endsAt: null, priceCents: 800, wasCents: 950 };

        expect(textOf({ requiredCents: 100 })).toBe('€10,50');
        expect(textOf({ offer, priceFrom: true, requiredCents: 100 })).toBe(
            'Oorspronkelijke prijs: €10,50 €9,00',
        );
    });

    it('shows an offer with the old price for a screen reader', () => {
        const offer = { endsAt: null, priceCents: 800, wasCents: 950 };

        expect(textOf({ offer })).toBe('Oorspronkelijke prijs: €9,50 €8,00');
    });

    it('leaves the old price out when it may not be shown', () => {
        const offer = { endsAt: null, priceCents: 800, wasCents: null };

        expect(textOf({ offer })).toBe('€8,00');
    });

    it('counts the pieces and names the unit', () => {
        expect(
            textOf({ unit: DishUnit.Kilo }, { pieces: 3, showsUnit: true }),
        ).toBe('€28,50 per kilo');
    });

    it('shows nothing without a price', () => {
        expect(textOf({ priceCents: null })).toBe('');
    });

    it('names the deposit as the setting says', () => {
        expect(depositText(15, DepositMode.Separate, t, 'nl')).toMatch(
            /^\+ €0,15 statiegeld$/,
        );
        expect(depositText(15, DepositMode.Included, t, 'nl')).toMatch(
            /^incl\. €0,15 statiegeld$/,
        );
        expect(depositText(15, DepositMode.Off, t, 'nl')).toBeNull();
        expect(depositText(0, DepositMode.Separate, t, 'nl')).toBeNull();
    });
});
