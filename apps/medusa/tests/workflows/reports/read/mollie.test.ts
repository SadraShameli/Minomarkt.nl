import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { Locale } from '@minomarkt/shared/values/locale';
import {
    AmountRowKind,
    PaymentOutcome,
    PayMethod,
    RefundState,
    RefundWay,
} from '@minomarkt/shared/values/order';
import { PageAction } from '@minomarkt/tests/fakes/mollie/page';
import { startMollie } from '@minomarkt/tests/fakes/mollie/server';
import { PaymentChoice } from '@minomarkt/tests/fakes/mollie/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    createPayment,
    MollieResult,
    refundPayment,
} from '~/modules/mollie/client';
import {
    compareItems,
    compareWithMollie,
    ItemKind,
    ItemState,
} from '~/workflows/reports/read/mollie';

import { figuresOf, rowsOf, textOf, titlesOf } from './blocks';
import {
    type PretendOrder,
    pretendShop,
    saleOf,
    type Tables,
    tablesOf,
} from './pretend-shop';

const NOON = new Date('2027-01-09T12:00:00Z');
const SHOP = 'http://127.0.0.1:1';
const JANUARY = { from: '2027-01-01', to: '2027-01-31' };

const { place, readKey } = vi.hoisted(() => {
    const place: { MOLLIE_API_ENDPOINT?: string } = {};
    return {
        place,
        readKey: vi.fn(),
    };
});

vi.mock('~/environment', () => ({
    readEnvironment: () => ({ SITE_ADDRESS: SHOP, ...place }),
}));
vi.mock('~/modules/system/settings/read', () => ({
    readKey,
    readSettings: vi.fn(),
}));

let folder: string;
let mollie: ReturnType<typeof startMollie>;

beforeEach(() => {
    folder = mkdtempSync(path.join(tmpdir(), 'compare-mollie-'));
    mollie = startMollie({
        port: 0,
        file: path.join(folder, 'state.json'),
        now: () => NOON,
    });
    place.MOLLIE_API_ENDPOINT = mollie.address;
    readKey.mockResolvedValue({ ok: true, value: 'test_invented' });
    vi.stubEnv('SHOP_MODE', 'local');
});

afterEach(async () => {
    vi.unstubAllEnvs();
    await mollie.stop();
    rmSync(folder, { recursive: true });
});

function press(address: string, fields: Record<string, string>) {
    return fetch(`${mollie.address}${address}`, {
        method: 'POST',
        body: new URLSearchParams(fields),
        redirect: 'manual',
    });
}

async function paid(attemptId: string, amountCents = 1090): Promise<string> {
    const answer = await createPayment({
        attemptId,
        orderId: 'order_1001',
        orderNumber: '1001',
        amountCents,
        language: Locale.Dutch,
        returnAddress: `${SHOP}/bestelling`,
        method: PayMethod.Ideal,
        cardToken: null,
    });
    if (answer.result !== MollieResult.Done) {
        throw new Error('The pretend Mollie made no payment.');
    }
    await press(`/pay/${answer.value.id}`, { choice: PaymentChoice.Paid });
    return answer.value.id;
}

function shopWith(
    orders: readonly PretendOrder[],
    numbers: readonly string[],
    refunds: Tables[string] = [],
) {
    const tables = tablesOf(orders);
    return pretendShop({
        ...tables,
        MolliePayments: (tables.MolliePayments ?? []).map((row, place) => ({
            ...row,
            mollie_id: numbers[place],
            created_at: NOON,
        })),
        RefundRecords: refunds,
    });
}

const SOLD: PretendOrder = {
    number: 1001,
    online: [{ cents: 1090, paidAt: NOON.toISOString() }],
    rows: [saleOf(1090)],
};

describe('compareWithMollie', () => {
    it('counts what is the same', async () => {
        const id = await paid('molpay_1');
        const report = await compareWithMollie(shopWith([SOLD], [id]), JANUARY);
        expect(figuresOf(report, 'Gelijk')).toMatchObject({
            Betaling: 1,
            'Betaling, bedrag': 1090,
        });
        expect(figuresOf(report, 'Online omzet')).toEqual({
            Geboekt: 1090,
            'Bij Mollie': 1090,
            Verschil: 0,
        });
        expect(rowsOf(report, 'Verschil per bestelling')).toEqual([]);
    });

    it('shows a payment that is missing here (11)', async () => {
        const id = await paid('molpay_1');
        const report = await compareWithMollie(shopWith([], []), JANUARY);
        expect(rowsOf(report, 'Alleen bij Mollie')).toEqual([
            ['Betaling', id, '2027-01-09', 1090],
        ]);
        expect(figuresOf(report, 'Online omzet').Verschil).toBe(-1090);
    });

    it('shows a payment that Mollie does not know', async () => {
        const report = await compareWithMollie(
            shopWith([SOLD], ['tr_unknown']),
            JANUARY,
        );
        expect(rowsOf(report, 'Alleen in de shop')).toEqual([
            ['#1001', 'Betaling', 'tr_unknown', '2027-01-09', 1090],
        ]);
    });

    it('shows both values when the amount differs', async () => {
        const id = await paid('molpay_1', 1100);
        const report = await compareWithMollie(shopWith([SOLD], [id]), JANUARY);
        expect(rowsOf(report, 'Ander bedrag of andere stand')).toEqual([
            ['#1001', 'Betaling', id, 1100, 'Betaald', 1090, 'Betaald'],
        ]);
    });

    it('keeps a payment that went back by itself apart', async () => {
        const first = await paid('molpay_1');
        const second = await paid('molpay_2');
        const twice: PretendOrder = {
            ...SOLD,
            online: [
                { cents: 1090, paidAt: NOON.toISOString() },
                {
                    cents: 1090,
                    outcome: PaymentOutcome.PaidBack,
                    paidAt: NOON.toISOString(),
                },
            ],
        };
        const report = await compareWithMollie(
            shopWith([twice], [first, second]),
            JANUARY,
        );
        expect(rowsOf(report, 'Automatisch terugbetaald')).toEqual([
            ['#1001', 'Betaling', second, '2027-01-09', 1090],
        ]);
        expect(figuresOf(report, 'Online omzet').Verschil).toBe(0);
    });

    it.each([
        [
            'Met de hand terugbetaald',
            { state: RefundState.Done, way: RefundWay.ByHand },
            [saleOf(1090), { kind: AmountRowKind.Refund, cents: -300 }],
        ],
        [
            'Terugbetaling loopt nog',
            { state: RefundState.Requested, way: RefundWay.Online },
            [saleOf(1090), { kind: AmountRowKind.Change, cents: -300 }],
        ],
        ['Andere dag', null, [{ ...saleOf(1090), bookedOn: '2027-02-01' }]],
    ])('gives the reason "%s"', async (reason, refund, rows) => {
        const id = await paid('molpay_1');
        const refunds =
            refund === null
                ? []
                : [
                      {
                          id: 'refrec_1',
                          order_id: 'order_1001',
                          mollie_payment_id: 'molpay_1001_0',
                          cash_payment_id: null,
                          mollie_refund_id: null,
                          amount_cents: 300,
                          accepted_at:
                              refund.state === RefundState.Done ? NOON : null,
                          requested_at: NOON,
                          purpose: 'order',
                          ...refund,
                      },
                  ];
        const report = await compareWithMollie(
            shopWith([{ ...SOLD, rows }], [id], refunds),
            JANUARY,
        );
        expect(
            rowsOf(report, 'Verschil per bestelling').map((row) => row.at(-1)),
        ).toEqual([reason]);
    });

    it('says that money the bank returned must still go back', async () => {
        const id = await paid('molpay_1');
        const returned: PretendOrder = {
            ...SOLD,
            chargebacks: [{ cents: 1090, reversedOn: '2027-01-20' }],
            rows: [
                saleOf(1090),
                { kind: AmountRowKind.Chargeback, cents: -1090 },
                { kind: AmountRowKind.ChargebackReversed, cents: 1090 },
                {
                    kind: AmountRowKind.Change,
                    cents: -300,
                    source: 'chargeb_1001_0',
                },
            ],
        };
        const report = await compareWithMollie(
            shopWith([returned], [id]),
            JANUARY,
        );
        expect(rowsOf(report, 'Verschil per bestelling')).toEqual([
            ['#1001', 790, 1090, 'Nog terug te betalen'],
        ]);
    });

    it('adds two parts of one refund together', async () => {
        const id = await paid('molpay_1');
        const answer = await refundPayment({
            paymentId: id,
            key: 'mino-refund:refrec_1',
            amountCents: 500,
        });
        const number =
            answer.result === MollieResult.Done ? answer.value.id : '';
        const part = {
            order_id: 'order_1001',
            mollie_payment_id: 'molpay_1001_0',
            cash_payment_id: null,
            mollie_refund_id: number,
            accepted_at: NOON,
            requested_at: NOON,
            state: RefundState.AtMollie,
            way: RefundWay.Online,
        };
        const report = await compareWithMollie(
            shopWith(
                [SOLD],
                [id],
                [
                    { ...part, id: 'a', amount_cents: 200, purpose: 'order' },
                    {
                        ...part,
                        id: 'b',
                        amount_cents: 300,
                        purpose: 'difference',
                    },
                ],
            ),
            JANUARY,
        );
        expect(figuresOf(report, 'Gelijk')).toMatchObject({
            Terugbetaling: 1,
            'Terugbetaling, bedrag': 500,
        });
    });

    it('gives no half result when Mollie does not answer', async () => {
        const id = await paid('molpay_1');
        await press(`/pay/${id}/actions`, { action: PageAction.Silence });
        await mollie.stop();
        const report = await compareWithMollie(shopWith([SOLD], [id]), JANUARY);
        mollie = startMollie({
            port: 0,
            file: path.join(folder, 'state.json'),
        });
        expect(titlesOf(report)).toEqual(['Mollie']);
        expect(textOf(report, 'Mollie')).toContain('Mollie antwoordt niet');
    });
});

describe('compareItems', () => {
    const chargeback = {
        cents: 1090,
        day: '2027-01-12',
        kind: ItemKind.Chargeback,
        number: 'chb_1',
        state: ItemState.Taken,
    };
    const ours = { ...chargeback, isReturned: false, orderId: 'order_1001' };

    it('sees that a chargeback was given back only at Mollie', () => {
        const returned = { ...chargeback, state: ItemState.Returned };
        expect(
            compareItems([returned], [ours], JANUARY).different,
        ).toHaveLength(1);
        expect(compareItems([chargeback], [ours], JANUARY).equal).toEqual([
            ours,
        ]);
    });

    it('leaves out what never happened, and other periods', () => {
        const notPaid = {
            ...chargeback,
            kind: ItemKind.Payment,
            state: ItemState.NotPaid,
        };
        const later = { ...chargeback, day: '2027-02-01' };
        expect(compareItems([notPaid, later], [], JANUARY).onlyMollie).toEqual(
            [],
        );
    });
});
