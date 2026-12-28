import type { OrderView } from '@minomarkt/shared/shapes/order';
import {
    DepositMode,
    RefundPurpose,
    RefundState,
} from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { isPackage } from '~/features/order/is-package';
import {
    orderEntries,
    orderSums,
} from '~/features/order/order-contents';

import { mixedOrder } from './mixed-order';

function changeLine(
    view: OrderView,
    id: string,
    changes: Partial<OrderView['lines'][number]>,
): OrderView {
    return {
        ...view,
        lines: view.lines.map((line) =>
            line.id === id ? { ...line, ...changes } : line,
        ),
    };
}

function withoutPackages(view: OrderView): OrderView {
    return {
        ...view,
        lines: view.lines.map((line) => ({ ...line, package: null })),
    };
}

function addsUp(view: OrderView): void {
    const sums = orderSums(view);
    const deposit = sums.deposit.isInside ? 0 : sums.deposit.cents;
    const coupons = sums.coupons.reduce((sum, { cents }) => sum + cents, 0);
    expect(
        sums.subtotalCents +
            sums.removed.reduce((sum, { cents }) => sum + cents, 0) +
            deposit -
            sums.looseSavingCents -
            coupons -
            sums.pointsCents,
    ).toBe(sums.totalCents);
}

describe('the dishes and packages of an order', () => {
    it('joins equal copies of a package', () => {
        const [ordered, soup, ...rest] = orderEntries(mixedOrder());
        expect(rest).toEqual([]);
        expect(ordered).toMatchObject({
            copies: 2,
            name: 'Grillpakket',
            savingCents: 324,
            totalCents: 2906,
        });
        if (ordered === undefined || !isPackage(ordered)) {
            throw new Error('The first entry is no package');
        }
        expect(
            ordered.dishes.map(({ line, pieces, totalCents }) => [
                line.name,
                pieces,
                totalCents,
            ]),
        ).toEqual([
            ['Grillschotel', 2, 2490],
            ['Cola', 2, 740],
        ]);
        expect(soup).toMatchObject({ pieces: 2, totalCents: 1100 });
    });

    it('keeps copies with other choices apart', () => {
        const view = changeLine(mixedOrder(), 'second-grill', {
            choices: [
                {
                    choiceId: 'choice_1',
                    groupId: 'group_1',
                    groupTitle: 'Saus',
                    label: 'Sambal',
                    priceCents: 0,
                },
            ],
        });
        const packages = orderEntries(view).filter(isPackage);
        expect(packages.map(({ copies }) => copies)).toEqual([1, 1]);
    });

    it('leaves out a dish that was taken off the order', () => {
        const entries = orderEntries(
            changeLine(mixedOrder(), 'soup', { pieces: 0 }),
        );
        expect(entries.every(isPackage)).toBe(true);
    });

    it('shows dishes apart when an old order knows no package', () => {
        const entries = orderEntries(withoutPackages(mixedOrder()));
        expect(entries).toHaveLength(5);
        expect(entries.some(isPackage)).toBe(false);
    });
});

describe('the amounts of an order', () => {
    it('takes the saving of packages off the subtotal', () => {
        expect(orderSums(mixedOrder())).toMatchObject({
            deposit: { cents: 30, isInside: false },
            looseSavingCents: 0,
            pointsCents: 500,
            refundOnItsWayCents: 0,
            refundedCents: 750,
            subtotalCents: 4006,
            totalCents: 3036,
        });
    });

    it('keeps a difference on its way apart from a refund on its way', () => {
        const view = mixedOrder();
        const refunds = view.refunds.map((refund) => ({
            ...refund,
            purpose:
                refund.state === RefundState.Done
                    ? refund.purpose
                    : RefundPurpose.Difference,
        }));
        expect(orderSums({ ...view, refunds })).toMatchObject({
            differenceOnItsWayCents: 250,
            refundOnItsWayCents: 0,
            refundedCents: 500,
        });
    });

    it('names the difference after a change by itself', () => {
        const view = mixedOrder();
        const refunds = view.refunds.map((refund) => ({
            ...refund,
            purpose: RefundPurpose.Difference,
            state: RefundState.Done,
        }));
        expect(orderSums({ ...view, refunds })).toMatchObject({
            differenceBackCents: 750,
            refundedCents: 0,
        });
    });

    it('names the saving when no dish says its package', () => {
        expect(orderSums(withoutPackages(mixedOrder()))).toMatchObject({
            looseSavingCents: 324,
            subtotalCents: 4330,
            totalCents: 3036,
        });
    });

    it('gives a dish that was taken off a row of its own', () => {
        const view = mixedOrder();
        const soup = view.lines.find(({ id }) => id === 'soup');
        if (soup === undefined) {
            throw new Error('The order has no soup');
        }
        const { amounts, id, name, refunded } = soup;
        const changed = {
            ...view,
            lines: view.lines.filter((line) => line !== soup),
            removedDishes: [{ amounts, id, name, refunded }],
        };
        expect(orderSums(changed)).toMatchObject({
            removed: [{ cents: 1100, name: 'Soep' }],
            subtotalCents: 2906,
            totalCents: 3036,
        });
        addsUp(changed);
    });

    it('knows a deposit that is inside the price', () => {
        const { deposit, totalCents } = orderSums(
            mixedOrder(DepositMode.Included),
        );
        expect(deposit).toEqual({ cents: 30, isInside: true });
        expect(totalCents).toBe(3006);
    });

    it.each([
        ['with its packages', mixedOrder()],
        ['without packages', withoutPackages(mixedOrder())],
        ['with a deposit inside', mixedOrder(DepositMode.Included)],
        ['without a deposit', mixedOrder(DepositMode.Off)],
    ])('adds up %s', (_name, view) => {
        addsUp(view);
    });

    it('gives the VAT once per rate and never for the deposit', () => {
        const view = mixedOrder();
        const { vat } = orderSums(view);
        expect(vat.map(({ rate }) => rate)).toEqual([900, 2100]);
        expect(vat.reduce((sum, { cents }) => sum + cents, 0)).toBe(
            view.amounts.total.vatCents,
        );
    });
});
