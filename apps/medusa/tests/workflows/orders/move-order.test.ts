import {
    moveAmounts,
    NOTHING_CHARGED_BACK,
    type OrderedLine,
} from '@minomarkt/money';
import { AmountPart, VatClass } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { closedDay, reopenedDay } from '~/workflows/orders/change-pickup-day';
import { isBookedOn, newRates } from '~/workflows/orders/move-tax-day';

const DAY = '2027-01-02';
const RATES = { [VatClass.Low]: 1000, [VatClass.High]: 2100 };
const NOTHING = {
    grossCents: 0,
    packageCents: 0,
    couponCents: 0,
    pointsCents: 0,
    netCents: 0,
    baseCents: 0,
    vatCents: 0,
};
const AMOUNTS = {
    ...NOTHING,
    grossCents: 1950,
    netCents: 1950,
    baseCents: 1789,
    vatCents: 161,
};

function line(
    lineId: string,
    refunded: OrderedLine['refunded'] = NOTHING,
): OrderedLine {
    return {
        ...AMOUNTS,
        chargedBack: NOTHING_CHARGED_BACK,
        coupons: [],
        lineId,
        part: AmountPart.Goods,
        pieces: 1,
        refunded,
        refundedCoupons: [],
        refundedPieces: 0,
        vatRate: 900,
    };
}

describe('newRates', () => {
    it('gives each line the percentage of its class', () => {
        const rates = newRates(
            [line('dish'), line('beer')],
            [
                { code: VatClass.Low, line_item_id: 'dish' },
                { code: VatClass.High, line_item_id: 'beer' },
            ],
            RATES,
        );
        expect(Object.fromEntries(rates)).toEqual({ dish: 1000, beer: 2100 });
    });

    it('keeps the percentage of a removed line without money left', () => {
        const rates = newRates([line('removed', AMOUNTS)], [], RATES);
        expect(rates.get('removed')).toBe(900);
    });

    it('keeps the percentage of a line that the bank emptied', () => {
        const emptied = {
            ...line('emptied'),
            chargedBack: { ...AMOUNTS, coupons: [] },
        };
        expect(newRates([emptied], [], RATES).get('emptied')).toBe(900);
    });

    it('keeps the percentage of a dish that is gone but still has money', () => {
        const goods = { ...line('gone'), pieces: 0 };
        const deposit = { ...goods, part: AmountPart.Deposit, vatRate: 0 };
        const rates = newRates(
            [goods, deposit, line('dish')],
            [{ code: VatClass.Low, line_item_id: 'dish' }],
            RATES,
        );
        expect(Object.fromEntries(rates)).toEqual({ dish: 1000, gone: 900 });
        const lines = [goods, deposit, line('dish')];
        const moved = moveAmounts({
            atBank: [],
            lines,
            newVatRates: rates,
            rows: [],
        });
        expect(moved.lines.map(({ vatRate }) => vatRate)).toEqual([
            900, 0, 1000,
        ]);
    });

    it('invents no percentage for a line that still has money', () => {
        expect(newRates([line('dish')], [], RATES).has('dish')).toBe(false);
    });
});

describe('isBookedOn', () => {
    it.each([
        ['the present pickup day', '2027-01-02', '2027-01-01', true],
        ['an earlier pickup day', '2027-01-01', '2027-01-01', false],
        ['a later pickup day', '2027-01-03', '2027-01-01', false],
        ['the day of a payment after pickup', '2027-01-04', '2027-01-04', true],
    ])('knows %s', (_, taxDay, bookedOn, isBooked) => {
        expect(isBookedOn({ booked_on: bookedOn, tax_day: taxDay }, DAY)).toBe(
            isBooked,
        );
    });
});

describe('a closed day', () => {
    const otherHours = {
        closed: false,
        closes: '16:00',
        day: DAY,
        opens: '14:00',
        person: null,
        reason: null,
    };

    it('keeps its reason, its person and its other hours', () => {
        const closed = closedDay(otherHours, DAY, 'Vakantie', 'staff_sam');
        expect(closed).toEqual({
            ...otherHours,
            closed: true,
            person: 'staff_sam',
            reason: 'Vakantie',
        });
        expect(reopenedDay(closed, 'staff_noor')).toEqual({
            ...otherHours,
            person: 'staff_noor',
        });
    });

    it('follows the week again when it had no other hours', () => {
        const closed = closedDay(null, DAY, '', null);
        expect(closed.reason).toBeNull();
        expect(reopenedDay(closed, null)).toBeNull();
    });

    it('stays the same row when nothing changes', () => {
        const closed = closedDay(null, DAY, 'Vakantie', 'staff_sam');
        expect(closedDay(closed, DAY, 'Iets anders', 'staff_noor')).toBe(
            closed,
        );
        expect(reopenedDay(otherHours, 'staff_noor')).toBe(otherHours);
        expect(reopenedDay(null, 'staff_noor')).toBeNull();
    });
});
