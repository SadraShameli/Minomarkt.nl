import { receiptPage } from '@minomarkt/print/layout/render';
import {
    finishReceipt,
    forgetPersonOf,
    withPresent,
} from '@minomarkt/print/receipt/build-receipt';
import { Receipt } from '@minomarkt/shared/shapes/receipt';
import {
    DocumentKind,
    PaperLayout,
    PayState,
} from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { DRINK, inventOrder, SOUP } from '../samples.ts';
import stored from './stored-receipts.json';

const PAPERS = Object.values(PaperLayout);

it('has an example of every kind', () => {
    expect(stored.map(({ kind }) => kind)).toEqual(Object.values(DocumentKind));
});

describe.each(stored)('a stored $kind from the first day', (old) => {
    it('opens, and keeps all it said', () => {
        expect(Receipt.parse(old)).toMatchObject(old);
    });

    it('gives the connector exactly what it gave then', () => {
        expect(finishReceipt(Receipt.parse(old)).data).toEqual(old.data);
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

it('names money that is open now also on an old receipt', () => {
    const [old] = stored;
    const order = inventOrder([SOUP, DRINK], {
        openCents: 340,
        payState: PayState.Paid,
    });
    expect(withPresent(Receipt.parse(old), order).data.rows).toContainEqual({
        label: 'Nog te betalen',
        value: '€3,40',
    });
});
