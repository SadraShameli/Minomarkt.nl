import { rowsOf } from '@minomarkt/medusa/tests/workflows/reports/read/blocks';
import {
    DAY,
    idOf,
    joinTables,
    type PretendOrder,
    pretendShop,
    saleOf,
    tablesOf,
} from '@minomarkt/medusa/tests/workflows/reports/read/pretend-shop';
import type { ReportBlock, ReportView } from '@minomarkt/shared/shapes/report';
import {
    AmountRowKind,
    CouponUseState,
    OrderState,
} from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import { couponsReport } from '~/workflows/reports/read/standard/coupons';
import { customersReport } from '~/workflows/reports/read/standard/customers';
import { StandardQuestion } from '~/workflows/reports/read/standard/question';

vi.mock('~/modules/system/settings/read', () => ({
    readSettings: vi.fn(),
}));

const PERIOD = { from: '2027-01-08', to: DAY };
const QUESTION = StandardQuestion.parse({ period: PERIOD });

function viewOf(blocks: ReportBlock[]): ReportView {
    return {
        blocks,
        contents: '',
        dateName: '',
        madeAt: '',
        title: '',
    };
}

describe('the customers report', () => {
    const order = (
        number: number,
        placedAt: string,
        keys: NonNullable<PretendOrder['record']>,
        cents = 1000,
    ): PretendOrder => ({
        number,
        placedAt,
        record: keys,
        rows: [saleOf(cents)],
    });

    const ORDERS: readonly PretendOrder[] = [
        order(1, '2027-01-08T10:00:00.000Z', {
            email_key: 'mail_1',
            phone_key: 'phone_1',
        }),
        order(2, '2027-01-09T10:00:00.000Z', {
            email_key: 'mail_1',
            phone_key: 'phone_2',
        }),
        {
            ...order(3, '2027-01-09T11:00:00.000Z', { phone_key: 'phone_2' }),
            rows: [saleOf(1000), { kind: AmountRowKind.Refund, cents: -400 }],
        },
        order(4, '2027-01-09T09:00:00.000Z', { email_key: 'mail_4' }, 1234),
        order(5, '2027-01-09T09:00:00.000Z', { email_key: 'mail_5' }, 500),
        {
            ...order(6, '2027-01-09T09:00:00.000Z', { email_key: 'mail_6' }),
            state: OrderState.Cancelled,
        },
    ];

    const guest = (number: number, name: string, email: string) => ({
        id: idOf(number),
        email,
        customer: { id: `guest_${number}`, has_account: false },
        shipping_address: { first_name: name, phone: '0612345678' },
    });

    const CONTACTS = [
        guest(1, 'Anna', 'anna@example.test'),
        guest(2, 'Anna', 'anna@example.test'),
        guest(3, 'Anne', 'anne@example.test'),
        {
            id: idOf(4),
            email: 'bram@example.test',
            customer: { id: 'cus_bram', has_account: true },
            shipping_address: null,
        },
        {
            id: idOf(5),
            email: null,
            customer: null,
            shipping_address: null,
        },
    ];

    const ACCOUNTS = [
        {
            id: 'cus_bram',
            created_at: '2026-05-01T10:00:00.000Z',
            email: 'bram@example.test',
            first_name: 'Bram',
            last_name: 'Voorbeeld',
            phone: null,
            addresses: [
                {
                    address_1: 'Voorbeeldstraat 1',
                    city: 'Voorbeeldstad',
                    postal_code: '1234 AB',
                },
            ],
        },
        {
            id: 'cus_new',
            created_at: '2027-01-08T10:00:00.000Z',
            email: 'nieuw@example.test',
            first_name: 'Nieuw',
        },
    ];

    async function report() {
        const scope = pretendShop(tablesOf(ORDERS), ({ entity }) =>
            entity === 'customer' ? ACCOUNTS : CONTACTS,
        );
        return viewOf(await customersReport(scope, QUESTION, PERIOD));
    }

    it('takes guests with the same address or phone together', async () => {
        const rows = rowsOf(await report(), 'Klanten');
        expect(rows[0]).toEqual([
            'Anne',
            'Gast',
            DAY,
            '2027-01-08',
            'anne@example.test',
            '0612345678',
            3,
            2600,
            867,
            null,
            null,
            null,
        ]);
    });

    it('shows an account with the address that was filled in', async () => {
        const rows = rowsOf(await report(), 'Klanten');
        expect(rows[1]).toEqual([
            'Bram Voorbeeld',
            'Account',
            DAY,
            '2026-05-01',
            'bram@example.test',
            null,
            1,
            1234,
            1234,
            'Voorbeeldstraat 1',
            '1234 AB',
            'Voorbeeldstad',
        ]);
    });

    it('names an erased person and a new account', async () => {
        const rows = rowsOf(await report(), 'Klanten');
        expect(rows.map((row) => [row[0], row[4]])).toEqual([
            ['Anne', 'anne@example.test'],
            ['Bram Voorbeeld', 'bram@example.test'],
            ['Verwijderde klant', null],
            ['Nieuw', 'nieuw@example.test'],
            ['Totaal', null],
        ]);
    });
});

describe('the coupons report', () => {
    const ORDERS: readonly PretendOrder[] = [
        {
            number: 1,
            rows: [saleOf(900)],
            dishes: [
                { name: 'Pizza', pieces: 1, cents: 900, couponCents: 100 },
            ],
        },
        {
            number: 2,
            rows: [saleOf(700)],
            dishes: [
                { name: 'Pizza', pieces: 1, cents: 700, couponCents: 300 },
            ],
        },
        {
            number: 3,
            state: OrderState.Cancelled,
            rows: [saleOf(900)],
            dishes: [
                { name: 'Pizza', pieces: 1, cents: 900, couponCents: 100 },
            ],
        },
    ];

    const use = (number: number, promotion_id: string) => ({
        order_id: idOf(number),
        promotion_id,
        state: CouponUseState.Used,
    });

    const PROMOTIONS = [
        {
            id: 'promo_ten',
            code: 'TIEN',
            created_at: '2027-01-01T10:00:00.000Z',
            application_method: { type: 'percentage', value: 10 },
            campaign: { ends_at: '2027-02-01T22:59:59.000Z' },
        },
        {
            id: 'promo_two',
            code: 'TWEE',
            created_at: '2027-01-02T10:00:00.000Z',
            application_method: { type: 'fixed', value: 2 },
            campaign: null,
        },
    ];

    const DISCOUNTS = [
        {
            id: idOf(2),
            items: [
                {
                    adjustments: [
                        { amount: 1, code: 'TIEN' },
                        { amount: 2, code: 'TWEE' },
                        { amount: 0.5, code: null },
                    ],
                },
            ],
        },
    ];

    it('has the discount per code, also of two in one order', async () => {
        const scope = pretendShop(
            joinTables(tablesOf(ORDERS), {
                CouponUses: [
                    use(1, 'promo_ten'),
                    use(2, 'promo_ten'),
                    use(2, 'promo_two'),
                    use(3, 'promo_ten'),
                ],
            }),
            ({ entity }) => (entity === 'order' ? DISCOUNTS : PROMOTIONS),
        );
        const report = viewOf(await couponsReport(scope, QUESTION, PERIOD));
        const kinds = ['10% korting', 'Vast bedrag'];
        expect(rowsOf(report, 'Kortingscodes')).toEqual([
            ['TIEN', 2, 200, '2027-01-01', '2027-02-01', kinds[0]],
            ['TWEE', 1, 200, '2027-01-02', null, kinds[1]],
            ['Totaal', 2, 400, null, null, null],
        ]);
    });
});
