import { DocumentKind } from '@minomarkt/shared/values/order';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { DOCUMENTS_MODULE } from '../../../apps/medusa/src/modules/documents/index.ts';
import type { DocumentsService } from '../../../apps/medusa/src/modules/documents/service.ts';
import { finishReceipt } from '../../../packages/print/src/receipt/build-receipt.ts';
import { inventReceipt } from '../../../packages/print/tests/samples.ts';
import { type StartedShop, startShop } from '../start.ts';

const AT_ONCE = 10;
const content = inventReceipt();

let shop: StartedShop;
let documents: DocumentsService;

beforeAll(async () => {
    shop = await startShop();
    documents = shop.scope.resolve<DocumentsService>(DOCUMENTS_MODULE);
});

afterAll(() => shop.stop());

function make(orderId: string, fails = false) {
    return documents.makeDocument(shop.scope, {
        fingerprint: 'content',
        kind: DocumentKind.Invoice,
        orderId,
        refundId: null,
        write: (paper) => {
            if (fails) {
                throw new Error('This invented invoice fails.');
            }
            return finishReceipt({ ...content, ...paper });
        },
    });
}

function placeOf(number: string): number {
    return Number(number.split('-')[2]);
}

describe('numbers of documents', () => {
    it('follow each other when ten are made at once (scenario 20)', async () => {
        const made = await Promise.all(
            Array.from({ length: AT_ONCE }, (_, place) =>
                make(`order_${place}`),
            ),
        );
        expect(
            made.map(({ number }) => placeOf(number)).toSorted((a, b) => a - b),
        ).toEqual(Array.from({ length: AT_ONCE }, (_, place) => place + 1));
    });

    it('are not used by a document that fails', async () => {
        const before = await make('order_before');
        await expect(make('order_fails', true)).rejects.toThrow('fails');
        const after = await make('order_after');
        expect(placeOf(after.number)).toBe(placeOf(before.number) + 1);
    });

    it('stay with the same content', async () => {
        const first = await make('order_same');
        expect(await make('order_same')).toEqual(first);
    });

    it('go on 100 further after a restore, without a visible document', async () => {
        const before = await make('order_before_restore');
        await documents.skipNumbers(shop.scope, 100);
        const after = await make('order_after_restore');
        expect(placeOf(after.number)).toBe(placeOf(before.number) + 101);
        expect(
            await documents.listDocuments({ order_id: 'after-restore' }),
        ).toEqual([]);
    });
});
