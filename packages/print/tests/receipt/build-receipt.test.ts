import {
    amountsOfRefund,
    forgetPersonOf,
    linesOfChange,
    withoutPerson,
    withPresent,
} from '@minomarkt/print/receipt/build-receipt';
import { connectorData } from '@minomarkt/print/receipt/connector-data';
import { Receipt } from '@minomarkt/shared/shapes/receipt';
import {
    DocumentKind,
    PayState,
    RefundPurpose,
    RefundState,
    RefundWay,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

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

function rowsOf(receipt: Receipt): number {
    const sum = (cents: readonly number[]) =>
        cents.reduce((total, one) => total + one, 0);
    return (
        sum(receipt.lines.map(({ grossCents }) => grossCents)) +
        sum(receipt.removedDishes.map(({ grossCents }) => grossCents)) +
        receipt.depositCents -
        sum(receipt.packageDiscounts.map(({ cents }) => cents)) -
        sum(receipt.coupons.map(({ cents }) => cents)) -
        receipt.pointsCents
    );
}

describe('a receipt', () => {
    it('has a line, the VAT and the amount without VAT per rate', () => {
        const receipt = inventReceipt();
        const data = connectorData(receipt);
        expect(Receipt.parse(receipt)).toEqual(receipt);
        expect(data.items.map(({ name, qty }) => [name, qty])).toEqual([
            ['Linzensoep', 2],
            ['Limonade', 1],
        ]);
        expect(valueOf(data.fees, 'Zonder btw 9%')).toBe('€10,00');
        expect(valueOf(data.fees, 'Waarvan btw 9%')).toBe('€0,90');
        expect(valueOf(data.fees, 'Zonder btw 21%')).toBe('€2,00');
        expect(valueOf(data.fees, 'Waarvan btw 21%')).toBe('€0,42');
        expect(valueOf(data.fees, 'Statiegeld')).toBe('€0,15');
        expect(data.total.replace(SPACE, ' ')).toBe('€13,47');
    });

    it('shows number, date, seller, pickup and payment', () => {
        const { rows, createdLabel } = connectorData({
            ...inventReceipt(),
            madeOn: '2027-02-11T12:00:00.000Z',
        });
        expect(createdLabel).toContain('Besteld op 9 jan');
        expect(valueOf(rows, 'Bon')).toBe('BON-2027-00001');
        expect(valueOf(rows, 'Uitgiftedatum')).toBe('11 februari 2027');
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
        const { fees, items } = connectorData(
            inventReceipt(inventOrder([inPackage])),
        );
        expect(valueOf(fees, 'Pakketkorting Voorbeeldpakket')).toContain(
            '2,00',
        );
        expect(valueOf(fees, 'Kortingscode PROEF10')).toContain('2,00');
        expect(valueOf(fees, 'Mino Punten')).toContain('1,00');
        expect(fees.filter(({ label }) => label.includes('POINTS'))).toEqual(
            [],
        );
        expect(items[0]?.meta).toEqual([
            { key: 'Pakket', value: 'Voorbeeldpakket' },
        ]);
    });

    it('names the package discount that went to a loose dish', () => {
        const receipt = inventReceipt(
            inventOrder([
                inventLine(
                    'Falafel',
                    [
                        inventAmounts('falafel', 1615, 0, {
                            discounts: { packageCents: 430 },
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
                ),
                inventLine('Linzensoep', [
                    inventAmounts('soup', 1595, 90, {
                        discounts: { packageCents: 370 },
                    }),
                ]),
            ]),
        );
        const { fees } = connectorData(receipt);
        expect(receipt.packageDiscounts).toEqual([
            {
                name: 'Voorbeeldpakket',
                cents: 430,
                sources: [{ lineId: 'falafel', cents: 430 }],
            },
            { name: '', cents: 370, sources: [] },
        ]);
        expect(valueOf(fees, 'Pakketkorting')).toBe('-€3,70');
        expect(rowsOf(receipt)).toBe(receipt.total.netCents);
    });

    it('gives a dish that was taken off a row of its own', () => {
        const refunded = inventAmounts('lamb', 200, 17, { pieces: 0 });
        const back = (state: RefundState, amountCents: number) => ({
            amountCents,
            at: PAPER.madeOn,
            id: `refund-${state}`,
            purpose: RefundPurpose.Order,
            state,
            way: RefundWay.Online,
        });
        const receipt = inventReceipt(
            inventOrder([SOUP], {
                payState: PayState.PartRefunded,
                refunds: [
                    back(RefundState.Done, 300),
                    back(RefundState.AtMollie, 200),
                    back(RefundState.Requested, 100),
                ],
                removedDishes: [
                    {
                        id: 'lamb',
                        name: 'Lamsspies',
                        amounts: [refunded],
                        refunded,
                    },
                ],
            }),
        );
        const { fees, items, rows } = connectorData(receipt);
        expect(items.map(({ name }) => name)).toEqual(['Linzensoep']);
        expect(valueOf(fees, 'Lamsspies (van de bestelling gehaald)')).toBe(
            '€2,00',
        );
        expect(valueOf(rows, 'Terugbetaald')).toBe('€5,00');
        expect(valueOf(rows, 'Totaal na terugbetaling')).toBe('€7,90');
        expect(rowsOf(receipt)).toBe(receipt.total.netCents);
    });

    it('says that nothing is left when everything went back', () => {
        const { rows } = connectorData(
            inventReceipt(
                inventOrder([SOUP], {
                    payState: PayState.Refunded,
                    refunds: [
                        {
                            amountCents: 1090,
                            at: PAPER.madeOn,
                            id: 'refund-all',
                            purpose: RefundPurpose.Order,
                            state: RefundState.AtMollie,
                            way: RefundWay.Online,
                        },
                    ],
                }),
            ),
        );
        expect(valueOf(rows, 'Terugbetaald')).toBe('€10,90');
        expect(valueOf(rows, 'Totaal na terugbetaling')).toBe('€0,00');
    });

    it('leaves out a VAT number that is not filled in', () => {
        const receipt = inventReceipt(undefined, {
            seller: { ...PAPER.seller, vat: null },
        });
        const { rows } = connectorData(receipt);
        expect(valueOf(rows, 'Btw-nummer')).toBeUndefined();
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
        const data = connectorData(
            inventReceipt(
                inventOrder([free], { openCents: 0, payState: PayState.ToPay }),
            ),
        );
        expect(data.total.replace(SPACE, ' ')).toBe('€0,00');
        expect(valueOf(data.fees, 'Waarvan btw 9%')).toBe('€0,00');
        expect(valueOf(data.rows, 'Betaalstatus')).toBe('Betaald');
    });

    it('shows the phone of who collects an old order', () => {
        const receipt = inventReceipt(
            inventOrder([SOUP], {
                collector: { name: 'Robin', phone: '+31600000011' },
            }),
        );
        expect(receipt.customer).toEqual({
            name: 'Sam Voorbeeld',
            phone: '+31600000011',
        });
    });

    it('can leave out who ordered', () => {
        const receipt = withoutPerson(
            inventReceipt(inventOrder([SOUP], { note: 'Zonder ui' })),
        );
        expect(receipt.customer).toBeNull();
        const { note, rows } = connectorData(receipt);
        expect(note).toBe('');
        expect(valueOf(rows, 'Klant')).toBeUndefined();
    });
});

describe('a receipt of which the person was erased', () => {
    it('keeps the dishes and amounts', () => {
        const receipt = inventReceipt(
            inventOrder([SOUP], { note: 'Zonder ui' }),
        );
        const erased = forgetPersonOf(receipt);
        expect(JSON.stringify(erased)).not.toMatch(/Sam|\+316|ui"/);
        expect(valueOf(connectorData(erased).rows, 'Klant')).toBe('Verwijderd');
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

describe('the open amount', () => {
    const SETTLED = ['Al betaald', 'Nog te betalen', 'Terugbetaling onderweg'];
    const read = (order: Parameters<typeof inventOrder>[1], paper = {}) => {
        const data = connectorData(
            inventReceipt(inventOrder([SOUP], order), paper),
        );
        return {
            settled: SETTLED.map((label) => valueOf(data.rows, label)),
            state: valueOf(data.rows, 'Betaalstatus'),
        };
    };

    it.each([DocumentKind.Receipt, DocumentKind.Invoice])(
        'stands on a %s next to what is paid',
        (kind) => {
            expect(read({ openCents: 340 }, { kind })).toEqual({
                settled: ['€7,50', '€3,40', undefined],
                state: 'Gedeeltelijk betaald',
            });
        },
    );

    it('is not named when everything is paid', () => {
        expect(read({ openCents: 0 })).toEqual({
            settled: [undefined, undefined, undefined],
            state: 'Betaald',
        });
    });

    it('changes nothing for an order that is paid at pickup', () => {
        expect(
            read({
                openCents: 1090,
                payState: PayState.ToPay,
                way: WayToPay.Cash,
            }),
        ).toEqual({
            settled: [undefined, undefined, undefined],
            state: 'Niet betaald',
        });
    });

    it.each([
        ['is not picked up', WayToPay.Cash],
        ['is cancelled', WayToPay.Online],
    ])('is not paid when nobody paid and the order %s', (_name, way) => {
        const receipt = inventReceipt(
            inventOrder([SOUP], {
                openCents: 0,
                paidCents: 0,
                payState: PayState.ToPay,
                way,
            }),
        );
        expect(receipt.paidCents).toBe(0);
        expect(valueOf(connectorData(receipt).rows, 'Betaalstatus')).toBe(
            'Niet betaald',
        );
    });

    it('is paid less than the order once a difference went back', () => {
        const order = inventOrder([SOUP], { openCents: 0, paidCents: 1590 });
        expect(inventReceipt(order).paidCents).toBe(1090);
    });

    it('is no amount to pay when money goes back', () => {
        expect(read({ openCents: -200 })).toEqual({
            settled: [undefined, undefined, '€2,00'],
            state: 'Betaald',
        });
    });

    it.each([
        [550, undefined, '€5,50'],
        [200, '€3,50', '€2,00'],
    ])(
        'says what the shop still has to pay back: %i cents',
        (owedCents, onItsWay, owed) => {
            const { rows } = connectorData(
                inventReceipt(
                    inventOrder([SOUP], { openCents: -550, owedCents }),
                ),
            );
            expect(valueOf(rows, 'Terugbetaling onderweg')).toBe(onItsWay);
            expect(valueOf(rows, 'Je krijgt nog terug')).toBe(owed);
        },
    );

    it('is the whole amount again after a chargeback', () => {
        expect(
            read({ openCents: 1090, payState: PayState.ChargedBack }),
        ).toEqual({
            settled: [undefined, '€10,90', undefined],
            state: 'Teruggeboekt',
        });
    });

    it('goes away on a saved receipt once it is paid', () => {
        const saved = inventReceipt(inventOrder([SOUP], { openCents: 340 }));
        const data = connectorData(withPresent(saved, inventOrder([SOUP])));
        expect(valueOf(data.rows, 'Nog te betalen')).toBeUndefined();
        expect(valueOf(data.rows, 'Betaalstatus')).toBe('Betaald');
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
                belongsTo: [{ number: PAPER.number, madeOn: PAPER.madeOn }],
            }),
            ...amounts,
        };
        expect(receipt.lines).toEqual([
            {
                lineId: 'soup',
                name: 'Linzensoep',
                pieces: 1,
                choices: [],
                packageName: null,
                grossCents: 545,
            },
        ]);
        const { i18n, rows } = connectorData(receipt);
        expect(valueOf(rows, 'Terugbetaald via')).toBe(
            'Teruggegeven in de winkel',
        );
        expect(valueOf(rows, 'Betaalstatus')).toBeUndefined();
        expect(valueOf(rows, 'Hoort bij')?.replaceAll('\n', ' ').trim()).toBe(
            'BON-2027-00001 van 9 januari 2027',
        );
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
                lineId: 'soup',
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
                    lineId: null,
                    name: 'Verlaging van de bestelling',
                    pieces: null,
                    choices: [],
                    packageName: null,
                    grossCents: 545,
                },
            ]);
        }
    });

    it('matches the removed line even when another has the same name', () => {
        const other = inventLine(SOUP.name, [inventAmounts('other', 800, 66)], {
            choices: [
                {
                    choiceId: 'large',
                    groupId: 'size',
                    groupTitle: 'Formaat',
                    label: 'Groot',
                    priceCents: 0,
                },
            ],
        });
        const before = inventReceipt(inventOrder([SOUP, other]));
        const left = inventAmounts('other', 200, 17, { pieces: 0 });
        const after = inventReceipt(
            inventOrder([SOUP], {
                removedDishes: [
                    {
                        id: other.id,
                        name: other.name,
                        amounts: [left],
                        refunded: left,
                    },
                ],
            }),
        );
        expect(linesOfChange(before, after)).toMatchObject([
            { lineId: other.id, choices: other.choices, grossCents: 600 },
        ]);
        const legacy = {
            ...after,
            removedDishes: [{ name: other.name, grossCents: 200, sources: [] }],
        };
        expect(linesOfChange(before, legacy)).toEqual([]);
    });

    it('lowers a dish that was taken off by what was not refunded', () => {
        const lamb = inventAmounts('lamb', 800, 66);
        const refunded = inventAmounts('lamb', 200, 17, { pieces: 0 });
        const before = inventReceipt(
            inventOrder([SOUP, inventLine('Lamsspies', [lamb])]),
        );
        const after = inventReceipt(
            inventOrder([SOUP], {
                removedDishes: [
                    {
                        id: 'lamb',
                        name: 'Lamsspies',
                        amounts: [refunded],
                        refunded,
                    },
                ],
            }),
        );
        expect(linesOfChange(before, after)).toMatchObject([
            { name: 'Lamsspies', pieces: 1, grossCents: 600 },
        ]);
    });
});
