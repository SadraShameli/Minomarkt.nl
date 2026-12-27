import type { Amounts } from '@minomarkt/shared/shapes/amounts';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    changeMoneyText,
    lostPackageTexts,
    type MoneyOfChange,
} from '~/workflows/staff-orders/change-text';

function amounts(netCents: number): Amounts {
    return {
        coupons: [],
        depositCents: 0,
        goodsCents: netCents,
        lines: [],
        packages: [],
        pointsEarned: 0,
        pointsSpent: 0,
        rates: [],
        total: {
            baseCents: netCents,
            couponCents: 0,
            grossCents: netCents,
            netCents,
            packageCents: 0,
            pointsCents: 0,
            vatCents: 0,
        },
    };
}

function textOf(
    [oldCents, newCents]: readonly [number, number],
    changes: Partial<MoneyOfChange> = {},
    state: OrderState = OrderState.Received,
): string {
    return changeMoneyText(
        {
            differenceCents: newCents - oldCents,
            new: amounts(newCents),
            old: amounts(oldCents),
            paidCents: oldCents,
            refunds: [],
            way: WayToPay.Cash,
            ...changes,
        },
        state,
    ).replaceAll('\u00A0', ' ');
}

describe('the line about money', () => {
    it('says how a paid order gets the rest', () => {
        expect(textOf([2500, 2850])).toBe(
            'De klant betaalt €3,50 bij. Dat gaat bij het afhalen.',
        );
        expect(textOf([2500, 2850], { way: WayToPay.Online })).toBe(
            'De klant betaalt €3,50 bij. Dat gaat met een betaallink.',
        );
    });

    it('says that the bank took the money of a removed dish', () => {
        expect(textOf([2000, 1000], { differenceCents: 0 })).toBe(
            'De klant krijgt hiervoor geen geld terug: de bank heeft het al teruggehaald.',
        );
    });

    it('says how money goes back', () => {
        expect(
            textOf([2500, 2150], {
                refunds: [{ amountCents: 350, way: 'online' }],
            }),
        ).toBe('De klant krijgt terug: €3,50 via Mollie.');
    });

    it('says what to collect for an order paid in the shop', () => {
        expect(textOf([2500, 2150], { paidCents: 0 })).toBe(
            'Te betalen bij het afhalen: €21,50 (was €25,00).',
        );
    });

    it('says that a waiting order gets a new link', () => {
        const waiting = OrderState.WaitingForPayment;
        expect(textOf([2500, 2150], { paidCents: 0 }, waiting)).toBe(
            'Nieuwe betaallink voor €21,50. De oude link sluit.',
        );
        expect(textOf([2500, 0], { paidCents: 0 }, waiting)).toBe(
            'De klant hoeft niets meer te betalen.',
        );
    });

    it('says when nothing changes in money', () => {
        expect(textOf([2500, 2500])).toBe('Het bedrag blijft gelijk.');
    });

    it('names a package that is broken', () => {
        const lostPackages = [{ name: 'Gezinsbox', savingCents: 400 }];
        const [text = ''] = lostPackageTexts({ lostPackages });
        expect(text.replaceAll('\u00A0', ' ')).toBe(
            'Gezinsbox is niet meer compleet. De pakketkorting van €4,00 vervalt.',
        );
    });
});
