import {
    documentFingerprint,
    printFingerprint,
} from '@minomarkt/print/receipt/fingerprint';
import type { Receipt } from '@minomarkt/shared/shapes/receipt';
import {
    DocumentKind,
    PayMethod,
    PayState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { inventReceipt, PAPER } from '../samples.ts';

const PRESENT: Partial<Receipt>[] = [
    { customer: { name: 'Robin Voorbeeld', phone: '+31600000000' } },
    { customer: { name: 'Sam Voorbeeld', phone: '+31600000011' } },
    { pickup: { day: '2027-01-09', start: '17:15', end: '17:30' } },
    { way: WayToPay.Cash },
    { method: PayMethod.PayPal },
    { payState: PayState.PartRefunded },
    { openCents: 340 },
    { owedCents: 550 },
    { paidCents: 750 },
    { refundedCents: 200 },
    { note: 'Zonder ui' },
    { number: 'BON-2027-00002' },
    { madeOn: '2027-01-10T14:06:00.000Z' },
    { seller: { ...PAPER.seller, vat: null } },
];

const FIXED: Partial<Receipt>[] = [
    { kind: DocumentKind.Invoice },
    { lines: [] },
    { coupons: [{ code: 'proef10', cents: 100 }] },
    {
        packageDiscounts: [
            { name: 'Voorbeeldpakket', cents: 100, sources: [] },
        ],
    },
    { removedDishes: [{ name: 'Lamsspies', grossCents: 200, sources: [] }] },
    { pointsCents: 100 },
    { depositCents: 0 },
    { rates: [] },
    { total: { ...inventReceipt().total, netCents: 1 } },
    {
        buyer: {
            company: 'Voorbeeld B.V.',
            street: 'Voorbeeldweg 2',
            postcode: '1234 AB',
            city: 'Voorbeeldstad',
            vat: null,
            reference: null,
        },
    },
];

it('ignores translation ids on existing prints and documents', () => {
    const receipt = inventReceipt();
    const older = {
        ...receipt,
        lines: receipt.lines.map((line) => ({ ...line, lineId: null })),
    };
    expect(printFingerprint(older)).toBe(printFingerprint(receipt));
    expect(documentFingerprint(older)).toBe(documentFingerprint(receipt));
});

it('ignores source allocations on removed dishes and discounts', () => {
    const row = { name: 'Soep', grossCents: 100, sources: [] };
    const discount = { name: 'Pakket', cents: 100, sources: [] };
    const receipt = {
        ...inventReceipt(),
        removedDishes: [row],
        packageDiscounts: [discount],
    };
    const sources = [{ lineId: 'soup', cents: 100 }];
    const current = {
        ...receipt,
        removedDishes: [{ ...row, sources }],
        packageDiscounts: [{ ...discount, sources }],
    };
    expect(printFingerprint(current)).toBe(printFingerprint(receipt));
    expect(documentFingerprint(current)).toBe(documentFingerprint(receipt));
});

describe('the fingerprint of a print', () => {
    const receipt = inventReceipt();

    it.each([...PRESENT, ...FIXED])('changes with %o', (change) => {
        expect(printFingerprint({ ...receipt, ...change })).not.toBe(
            printFingerprint(receipt),
        );
    });

    it('is the same for other places of the same fields', () => {
        const turned = Object.fromEntries(
            Object.entries(receipt).toReversed(),
        ) as Receipt;
        expect(printFingerprint(turned)).toBe(printFingerprint(receipt));
    });
});

describe('the fingerprint of a document', () => {
    const receipt = inventReceipt();

    it.each(PRESENT)('stays the same with %o', (change) => {
        expect(documentFingerprint({ ...receipt, ...change })).toBe(
            documentFingerprint(receipt),
        );
    });

    it.each(FIXED)('changes with %o', (change) => {
        expect(documentFingerprint({ ...receipt, ...change })).not.toBe(
            documentFingerprint(receipt),
        );
    });
});
