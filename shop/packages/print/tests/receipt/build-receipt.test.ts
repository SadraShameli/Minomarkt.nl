import { Receipt } from '@minomarkt/shared/shapes/receipt';
import {
    AmountPart,
    DocumentKind,
    PayState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    amountsOfRefund,
    forgetPersonOf,
    linesOfChange,
    withoutPerson,
    withPresent,
} from '../../src/receipt/build-receipt.ts';
import {
    addColumns,
    DRINK,
    inventAmounts,
    inventLine,
    inventOrder,
    inventReceipt,
    PAPER,
    SOUP,
} from '../samples.ts';

const SPACE = /\u00A0/g;

function valueOf(
    rows: readonly { label: string; amount?: string; value?: string }[],
    label: string,
): string | undefined {
    const row = rows.find((one) => one.label === label);
    return (row?.amount ?? row?.value)?.replace(SPACE, ' ');
}

describe('a receipt', () => {
    it('has a line, the VAT and the amount without VAT per rate', () => {
        const receipt = inventReceipt();
        const { data } = receipt;
        expect(Receipt.parse(receipt)).toEqual(receipt);
        expect(data.items.map(({ name, qty }) => [name, qty])).toEqual([
            ['Linzensoep', 2],
            ['Limonade', 1],
        ]);
        expect(valueOf(data.fees, 'Zonder btw 9%')).toBe('€ 10,00');
        expect(valueOf(data.fees, 'Waarvan btw 9%')).toBe('€ 0,90');
        expect(valueOf(data.fees, 'Zonder btw 21%')).toBe('€ 2,00');
        expect(valueOf(data.fees, 'Waarvan btw 21%')).toBe('€ 0,42');
        expect(valueOf(data.fees, 'Statiegeld')).toBe('€ 0,15');
        expect(data.total.replace(SPACE, ' ')).toBe('€ 13,47');
    });

    it('shows number, date, seller, pickup and payment', () => {
        const { rows } = inventReceipt().data;
        expect(valueOf(rows, 'Bon')).toBe('BON-2027-00001');
        expect(valueOf(rows, 'Datum')).toBe('9 januari 2027');
        expect(valueOf(rows, 'Bedrijfsnaam')).toBe('Voorbeeld Eten B.V.');
        expect(valueOf(rows, 'KvK')).toBe('00000000');
        expect(valueOf(rows, 'Btw-nummer')).toBe('NL000000000B00');
        expect(valueOf(rows, 'Klant')).toBe('Sam Voorbeeld');
        expect(valueOf(rows, 'Betaling')).toBe('iDEAL');
        expect(valueOf(rows, 'Betaalstatus')).toBe('Betaald');
        expect(rows.find(({ label }) => label === 'Afhaal')?.value).toContain(
            '17:00\u00A0-\u00A017:15',
        );
    });

    it('shows package, coupon and points each as a line', () => {
        const inPackage = inventLine(
            'Falafel',
            [
                inventAmounts('falafel', 2000, 124, {
                    discounts: {
                        packageCents: 200,
                        couponCents: 200,
                        pointsCents: 100,
                        coupons: [
                            { code: 'proef10', cents: 200 },
                            { code: 'points', cents: 100 },
                        ],
                    },
                }),
            ],
            {
                package: {
                    key: 'package',
                    packageId: null,
                    itemId: null,
                    pieces: 1,
                    name: 'Voorbeeldpakket',
                    price: null,
                    items: null,
                },
            },
        );
        const { fees, items } = inventReceipt(inventOrder([inPackage])).data;
        expect(valueOf(fees, 'Pakketkorting Voorbeeldpakket')).toContain('2,00');
        expect(valueOf(fees, 'Kortingscode PROEF10')).toContain('2,00');
        expect(valueOf(fees, 'Mino Punten')).toContain('1,00');
        expect(fees.filter(({ label }) => label.includes('POINTS'))).toEqual([]);
        expect(items[0]?.meta).toEqual([
            { key: 'Pakket', value: 'Voorbeeldpakket' },
        ]);
    });

    it('leaves out a VAT number that is not filled in', () => {
        const receipt = inventReceipt(undefined, {
            seller: { ...PAPER.seller, vat: null },
        });
        expect(valueOf(receipt.data.rows, 'Btw-nummer')).toBeUndefined();
    });

    it('calls an order of zero euros paid', () => {
        const free = inventLine('Soep', [
            inventAmounts('free', 500, 0, {
                discounts: {
                    couponCents: 500,
                    coupons: [{ code: 'gratis', cents: 500 }],
                },
            }),
        ]);
        const { data } = inventReceipt(
            inventOrder([free], { openCents: 0, payState: PayState.ToPay }),
        );
        expect(data.total.replace(SPACE, ' ')).toBe('€ 0,00');
        expect(valueOf(data.fees, 'Waarvan btw 9%')).toBe('€ 0,00');
        expect(valueOf(data.rows, 'Betaalstatus')).toBe('Betaald');
    });

    it('shows the phone of who collects an old order', () => {
        const receipt = inventReceipt(
            inventOrder([SOUP], {
                collector: { name: 'Robin', phone: '+31611111111' },
            }),
        );
        expect(receipt.customer).toEqual({
            name: 'Sam Voorbeeld',
            phone: '+31611111111',
        });
    });

    it('can leave out who ordered', () => {
        const receipt = withoutPerson(
            inventReceipt(inventOrder([SOUP], { note: 'Zonder ui' })),
        );
        expect(receipt.customer).toBeNull();
        expect(receipt.data.note).toBe('');
        expect(valueOf(receipt.data.rows, 'Klant')).toBeUndefined();
    });
});

describe('a receipt of which the person was erased', () => {
    it('keeps the dishes and amounts', () => {
        const receipt = inventReceipt(
            inventOrder([SOUP], { note: 'Zonder ui' }),
        );
        const erased = forgetPersonOf(receipt);
        expect(JSON.stringify(erased)).not.toMatch(/Sam|\+316|ui"/);
        expect(valueOf(erased.data.rows, 'Klant')).toBe('Verwijderd');
        expect(erased.lines).toEqual(receipt.lines);
        expect(erased.rates).toEqual(receipt.rates);
    });
});

describe('a saved receipt', () => {
    const moved = inventOrder([SOUP], {
        payState: PayState.PartRefunded,
        pickup: { day: '2027-01-09', start: '18:00', end: '18:15' },
    });

    it('shows the pickup time and payment of now', () => {
        const saved = inventReceipt(inventOrder([SOUP]));
        const shown = withPresent(saved, moved);
        expect(shown).toMatchObject({
            payState: PayState.PartRefunded,
            pickup: { start: '18:00' },
        });
        expect(shown.lines).toEqual(saved.lines);
        expect(shown.number).toBe(saved.number);
    });

    it('does not bring back a person who was erased', () => {
        const erased = forgetPersonOf(inventReceipt(inventOrder([SOUP])));
        expect(withPresent(erased, moved).customer?.name).toBe('Verwijderd');
    });
});

describe('a refund receipt', () => {
    const share = inventAmounts('soup', 545, 45);

    it('shows what went back, how, and the first receipt', () => {
        const order = inventOrder([SOUP, DRINK], { way: WayToPay.Cash });
        const amounts = amountsOfRefund({
            changedLines: [],
            rates: [share],
            shares: [
                {
                    name: 'Linzensoep',
                    choices: [],
                    packageName: null,
                    amounts: share,
                },
            ],
            total: addColumns([share]),
        });
        const receipt = {
            ...inventReceipt(order, {
                kind: DocumentKind.RefundReceipt,
                number: 'TERUG-2027-00001',
                belongsTo: [
                    { number: PAPER.number, madeOn: PAPER.madeOn },
                ],
            }),
            ...amounts,
        };
        expect(receipt.lines).toEqual([
            {
                name: 'Linzensoep',
                pieces: 1,
                choices: [],
                packageName: null,
                grossCents: 545,
            },
        ]);
        const { i18n, rows } = receipt.data;
        expect(valueOf(rows, 'Terugbetaald via')).toBe(
            'Teruggegeven in de winkel',
        );
        expect(valueOf(rows, 'Betaalstatus')).toBeUndefined();
        expect(
            valueOf(rows, 'Hoort bij')?.replaceAll('\n', ' ').trim(),
        ).toBe('BON-2027-00001 van 9 januari 2027');
        expect(i18n.totalLabel).toBe('Totaal terugbetaald');
    });

    it('shows the dishes of a change when they add up', () => {
        const before = inventReceipt(inventOrder([SOUP, DRINK]));
        const after = inventReceipt(
            inventOrder([
                inventLine('Linzensoep', [inventAmounts('soup', 545, 45)]),
                DRINK,
            ]),
        );
        const changedLines = linesOfChange(before, after);
        expect(changedLines).toEqual([
            {
                name: 'Linzensoep',
                pieces: 1,
                choices: [],
                packageName: null,
                grossCents: 545,
            },
        ]);
        const total = addColumns([share]);
        const refund = { rates: [share], shares: [], total };
        expect(amountsOfRefund({ ...refund, changedLines }).lines).toEqual(
            changedLines,
        );
        for (const lines of [[], [...changedLines, ...changedLines]]) {
            expect(
                amountsOfRefund({ ...refund, changedLines: lines }).lines,
            ).toEqual([
                {
                    name: 'Verlaging van de bestelling',
                    pieces: null,
                    choices: [],
                    packageName: null,
                    grossCents: 545,
                },
            ]);
        }
    });
});
