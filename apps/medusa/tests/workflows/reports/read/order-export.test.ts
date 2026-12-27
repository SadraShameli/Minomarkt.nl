import {
    AmountPart,
    AmountRowKind,
    CouponUseState,
    OrderState,
} from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import {
    OrderExportQuestion,
    readOrderExport,
} from '~/workflows/reports/read/order-export';

import {
    DAY,
    idOf,
    joinTables,
    type PretendOrder,
    pretendShop,
    saleOf,
    tablesOf,
} from './pretend-shop.ts';

vi.mock('~/modules/system/settings/read', () => ({
    readSettings: vi.fn(),
}));

const YEAR = { from: '2027-01-01', to: '2027-12-31' };

const FULL: PretendOrder = {
    number: 12,
    state: OrderState.PickedUp,
    record: { picked_up_at: new Date('2027-01-09T16:05:00.000Z') },
    notes: [
        { fromCustomer: true, text: 'Graag zonder ui' },
        { person: 'staff_1', text: 'Alleen voor het team' },
    ],
    dishes: [
        {
            name: 'Pizza',
            pieces: 2,
            lineId: 'pizza',
            choices: [
                {
                    choiceId: 'cheese',
                    groupId: 'extra',
                    groupTitle: 'Extra',
                    label: 'Kaas',
                    priceCents: 100,
                },
            ],
        },
        { name: 'Ayran', pieces: 1, lineId: 'ayran' },
        {
            name: 'Statiegeld',
            pieces: 1,
            lineId: 'ayran',
            part: AmountPart.Deposit,
        },
    ],
    rows: [
        {
            kind: AmountRowKind.Sale,
            cents: 1000,
            vatCents: 83,
            packageCents: 50,
            couponCents: 30,
            pointsCents: 20,
        },
        {
            kind: AmountRowKind.Sale,
            cents: 209,
            vatCents: 36,
            vatRate: 2100,
        },
        {
            kind: AmountRowKind.Sale,
            cents: 25,
            part: AmountPart.Deposit,
            vatRate: 0,
        },
        { kind: AmountRowKind.Refund, cents: -209, vatCents: -36 },
    ],
    online: [{ cents: 1234 }],
    refunds: [{ cents: 209 }],
};

const ERASED: PretendOrder = {
    number: 13,
    notes: [{ fromCustomer: true, text: 'Had gewist moeten zijn' }],
    rows: [saleOf(1234)],
};

const CONTACTS = [
    {
        id: idOf(12),
        email: 'anna@example.test',
        customer: { id: 'cus_anna', has_account: true },
        shipping_address: {
            first_name: 'Anna',
            last_name: 'Voorbeeld',
            phone: '0612345678',
        },
    },
    {
        id: idOf(13),
        email: null,
        customer: null,
        shipping_address: { phone: '0612345678' },
    },
];

function shopWith(orders: readonly PretendOrder[]) {
    const more = {
        CouponUses: [
            {
                order_id: idOf(12),
                promotion_id: 'promo_1',
                state: CouponUseState.Used,
            },
        ],
        VatRates: [{ rate: 2100 }, { rate: 900 }, { rate: 900 }],
    };
    return pretendShop(joinTables(tablesOf(orders), more), ({ entity }) => {
        switch (entity) {
            case 'order': {
                return CONTACTS;
            }
            case 'promotion': {
                return [{ id: 'promo_1', code: 'WELKOM', created_at: DAY }];
            }
            default: {
                return [
                    {
                        id: 'pizza',
                        metadata: { package: { name: 'Familiepakket' } },
                    },
                    { id: 'ayran', metadata: null },
                ];
            }
        }
    });
}

async function read(orders: readonly PretendOrder[], values: object = {}) {
    const { columns, turns } = await readOrderExport(
        shopWith(orders),
        OrderExportQuestion.parse({ period: YEAR, ...values }),
    );
    const read = await Array.fromAsync(turns);
    const lines = read
        .flat()
        .map((line) =>
            Object.fromEntries(
                line.map((cell, place) => [
                    String(columns[place]),
                    cell?.value ?? null,
                ]),
            ),
        );
    return { columns, lines, sizes: read.map(({ length }) => length) };
}

describe('the file with all orders', () => {
    it('has one line per order with every column', async () => {
        const { columns, lines } = await read([FULL]);
        expect(lines).toEqual([
            {
                Nummer: 12,
                'Geplaatst op': '2027-01-09 10:00',
                Stand: 'Opgehaald',
                Afhaaldag: DAY,
                Afhaaltijd: '17:00 tot 17:15',
                'Opgehaald op': '2027-01-09 17:05',
                Naam: 'Anna Voorbeeld',
                Telefoon: '0612345678',
                'E-mail': 'anna@example.test',
                'Account of gast': 'Account',
                'Opmerking van de klant': 'Graag zonder ui',
                Gerechten: '2 × Pizza (Kaas) uit Familiepakket; 1 × Ayran',
                Herkomst: 'Direct',
                Betaalmethode: 'iDEAL',
                'Nummer bij Mollie': 'tr_12_0',
                Kortingscodes: 'WELKOM',
                Bruto: 1309,
                Pakketkorting: 50,
                'Korting met code': 30,
                'Korting met punten': 20,
                Statiegeld: 25,
                Totaal: 1234,
                'Btw 9%': 83,
                'Btw 21%': 36,
                'Btw andere tarieven': 0,
                Terugbetaald: 209,
                'Nog open': 0,
            },
        ]);
        expect(Object.keys(lines[0] ?? {})).toEqual(columns);
    });

    it('holds nothing of an erased person', async () => {
        const { lines } = await read([ERASED]);
        expect(lines[0]).toMatchObject({
            Naam: 'Verwijderde klant',
            Telefoon: null,
            'E-mail': null,
            'Opmerking van de klant': null,
            Totaal: 1234,
        });
        expect(JSON.stringify(lines)).not.toContain('gewist moeten');
    });

    it('can hold only some states', async () => {
        const { lines } = await read([FULL, ERASED], {
            states: [OrderState.Received],
        });
        expect(lines.map(({ Nummer }) => Nummer)).toEqual([13]);
    });

    it('reads a year in parts of 500', async () => {
        const orders = Array.from({ length: 1001 }, (_, place) => ({
            number: place + 100,
            rows: [saleOf(1234)],
        }));
        const { sizes } = await read(orders);
        expect(sizes).toEqual([500, 500, 1]);
    });
});
