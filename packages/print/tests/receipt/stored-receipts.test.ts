import { receiptPage } from '@minomarkt/print/layout/render';
import {
    forgetPersonOf,
    withPresent,
} from '@minomarkt/print/receipt/build-receipt';
import { connectorData } from '@minomarkt/print/receipt/connector-data';
import { Receipt } from '@minomarkt/shared/shapes/receipt';
import {
    DocumentKind,
    PaperLayout,
    PayState,
} from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { DRINK, inventOrder, inventReceipt, SOUP } from '../samples.ts';
import stored from './stored-receipts.json';

const PAPERS = Object.values(PaperLayout);

it('has an example of every kind', () => {
    expect([...new Set(stored.map(({ kind }) => kind))]).toEqual(
        Object.values(DocumentKind),
    );
});

describe.each(stored)('a stored $kind, $number,', (old) => {
    it('opens, and keeps all it said', () => {
        expect(Receipt.parse(old)).toMatchObject(old);
    });

    it.each(PAPERS)(
        'is printed on %s without a word about open money',
        (paper) => {
            const page = receiptPage(Receipt.parse(old), paper);
            expect(page).toContain(old.number);
            expect(page).not.toMatch(/Al betaald|Nog te betalen|onderweg/);
        },
    );

    it('can still forget who ordered', () => {
        expect(forgetPersonOf(Receipt.parse(old))).toMatchObject({
            customer: { name: 'Verwijderd' },
            total: old.total,
        });
    });
});

it('accepts both old lines and the same lines with translation ids', () => {
    const old = Receipt.parse(stored[0]);
    expect(old.lines[0]?.lineId).toBeNull();
    const current = inventReceipt(inventOrder([SOUP]));
    expect(Receipt.parse(current).lines[0]?.lineId).toBe(SOUP.id);
});

it('opens grouped amounts saved before source lines existed', () => {
    const old = Receipt.parse({
        ...stored[0],
        removedDishes: [{ name: 'Soep', grossCents: 100 }],
        packageDiscounts: [{ name: 'Pakket', cents: 50 }],
    });
    expect(old.removedDishes[0]?.sources).toEqual([]);
    expect(old.packageDiscounts[0]?.sources).toEqual([]);
});

it('names money that is open now also on an old receipt', () => {
    const order = inventOrder([SOUP, DRINK], {
        openCents: 340,
        payState: PayState.Paid,
    });
    const receipt = withPresent(Receipt.parse(stored[0]), order);
    expect(connectorData(receipt).rows).toContainEqual({
        label: 'Nog te betalen',
        value: '€3,40',
    });
});
