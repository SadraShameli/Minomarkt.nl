import {
    PaymentCollectionStatus,
    PaymentSessionStatus,
} from '@medusajs/framework/utils';
import { describe, expect, it, vi } from 'vitest';

import {
    CashWay,
    chooseCashWay,
} from '../../../src/workflows/payments/cash-payment.ts';
import {
    findOpenCollection,
    type PaymentAtMedusa,
    type PaymentCollection,
} from '../../../src/workflows/payments/medusa-payments.ts';

vi.mock('../../../src/modules/system/settings/read.ts', () => ({
    readSettings: vi.fn(),
}));

const NOW = new Date('2027-01-09T12:00:00Z');

function cash(changes: Partial<PaymentAtMedusa> = {}): PaymentAtMedusa {
    return {
        id: 'pay_cash',
        provider_id: 'pp_system_default',
        amount: '25',
        captured_at: null,
        canceled_at: null,
        captures: [],
        ...changes,
    };
}

function collection(
    payments: PaymentAtMedusa[],
    changes: Partial<PaymentCollection> = {},
): PaymentCollection {
    return {
        id: 'paycol_1',
        status: PaymentCollectionStatus.AUTHORIZED,
        currency_code: 'eur',
        created_at: NOW,
        payments,
        payment_sessions: [],
        ...changes,
    };
}

describe('chooseCashWay', () => {
    it('captures the cash payment of the order (33)', () => {
        expect(chooseCashWay([collection([cash()])], 2500, [])).toEqual({
            amountCents: 2500,
            collectionId: null,
            paymentId: 'pay_cash',
            way: CashWay.Capture,
        });
    });

    it('never records the old amount after a change (16)', () => {
        const changed = collection([cash({ canceled_at: NOW })], {
            status: PaymentCollectionStatus.NOT_PAID,
        });
        expect(chooseCashWay([changed], 3050, [])).toEqual({
            amountCents: 3050,
            collectionId: 'paycol_1',
            paymentId: null,
            way: CashWay.Collection,
        });
    });

    it('takes an open difference on its own collection (12)', () => {
        const paid = collection(
            [
                cash({
                    id: 'pay_mollie',
                    provider_id: 'pp_mollie',
                    captured_at: NOW,
                }),
            ],
            { id: 'paycol_old', status: PaymentCollectionStatus.COMPLETED },
        );
        const difference = collection([], {
            id: 'paycol_new',
            status: PaymentCollectionStatus.AWAITING,
        });
        expect(
            chooseCashWay([difference, paid], 550, []).collectionId,
        ).toBe('paycol_new');
    });

    it('writes only our row after a step was put back (42)', () => {
        const captured = cash({ captured_at: NOW, captures: [{ id: 'c' }] });
        expect(
            chooseCashWay([collection([captured])], 2500, []),
        ).toMatchObject({ paymentId: 'pay_cash', way: CashWay.OwnTable });
    });

    it('never uses a payment twice that our table still counts', () => {
        const captured = cash({ captured_at: NOW, captures: [{ id: 'c' }] });
        const difference = collection([], {
            id: 'paycol_new',
            status: PaymentCollectionStatus.NOT_PAID,
        });
        expect(
            chooseCashWay([collection([captured]), difference], 550, [
                'pay_cash',
            ]),
        ).toMatchObject({
            collectionId: 'paycol_new',
            way: CashWay.Collection,
        });
    });

    it('records nothing when nothing is open (17)', () => {
        expect(chooseCashWay([], 0, []).way).toBe(CashWay.Nothing);
        expect(chooseCashWay([], -550, []).way).toBe(CashWay.Nothing);
    });
});

describe('findOpenCollection', () => {
    it('skips what is paid, cancelled or still agreed as cash', () => {
        const waiting = collection([], {
            id: 'paycol_waiting',
            status: PaymentCollectionStatus.AWAITING,
            payment_sessions: [
                {
                    id: 'payses_1',
                    provider_id: 'pp_mollie',
                    status: PaymentSessionStatus.PENDING_AUTHORIZATION,
                    amount: '5.5',
                    data: {},
                    payment: null,
                },
            ],
        });
        expect(
            findOpenCollection([
                collection([cash()]),
                collection([], { status: PaymentCollectionStatus.CANCELED }),
                waiting,
            ])?.id,
        ).toBe('paycol_waiting');
    });
});
