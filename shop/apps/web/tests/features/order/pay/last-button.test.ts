import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    lastButtonText,
    optionOf,
    type PayPlace,
    payOptions,
    wayInSentence,
    wayOf,
} from '~/features/order/pay/ways-to-pay';

const CASH = wayOf(WayToPay.Cash);
const ONLINE = Object.values(PayMethod).map(wayOf);

describe('the last button', () => {
    it.each<[PayPlace, string, string]>([
        [
            'checkout',
            'Bestellen en betalen',
            'Bestellen en betalen bij afhalen',
        ],
        ['order', 'Nu betalen', 'Bestelling bevestigen'],
    ])('has the texts of the %s', (place, online, cash) => {
        for (const chosen of [null, ...ONLINE]) {
            expect(lastButtonText(place, 2500, chosen)).toBe(online);
        }
        expect(lastButtonText(place, 2500, CASH)).toBe(cash);
    });

    it('names no paying when nothing is due', () => {
        for (const chosen of [null, CASH, ...ONLINE]) {
            expect(lastButtonText('checkout', 0, chosen)).toBe(
                'Bestelling plaatsen',
            );
        }
    });
});

describe('the ways to pay', () => {
    it('are the ones that are on, in a fixed order', () => {
        const payMethods = [PayMethod.CreditCard, PayMethod.Ideal];
        expect(
            payOptions({
                payMethods,
                waysToPay: [WayToPay.Cash, WayToPay.Online],
            }),
        ).toEqual(['ideal', 'creditcard', 'cash']);
        expect(
            payOptions({ payMethods, waysToPay: [WayToPay.Cash] }),
        ).toEqual(['cash']);
        expect(payOptions({ payMethods, waysToPay: [] })).toEqual([]);
    });

    it('go to an option and back', () => {
        for (const chosen of [CASH, ...ONLINE]) {
            expect(wayOf(optionOf(chosen))).toEqual(chosen);
        }
    });

    it('can stand in a sentence', () => {
        expect(wayInSentence(CASH)).toBe('contant bij het ophalen');
        expect(wayInSentence(wayOf(PayMethod.Ideal))).toBe(
            'met iDEAL of Wero',
        );
    });
});
