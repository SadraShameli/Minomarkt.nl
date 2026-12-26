import { DocumentKind } from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import {
    nextNumber,
    skipNumbers,
} from '../../../src/modules/documents/numbering.ts';

const JANUARY = new Date('2027-01-09T12:00:00.000Z');

function databaseWith(last: number | null) {
    return { execute: vi.fn(async () => [{ last }]) } as unknown as Parameters<
        typeof nextNumber
    >[0];
}

describe('the next number', () => {
    it.each([
        [DocumentKind.Receipt, null, 'BON-2027-00001'],
        [DocumentKind.Receipt, 41, 'BON-2027-00042'],
        [DocumentKind.RefundReceipt, 9, 'TERUG-2027-00010'],
        [DocumentKind.Invoice, 99_999, 'FACTUUR-2027-100000'],
    ])('of a %s after %s is %s', async (kind, last, number) => {
        expect(await nextNumber(databaseWith(last), kind, JANUARY)).toBe(
            number,
        );
    });

    it('starts again in the new year of the shop', async () => {
        const newYear = new Date('2027-12-31T23:30:00.000Z');
        const database = databaseWith(null);
        expect(await nextNumber(database, DocumentKind.Receipt, newYear)).toBe(
            'BON-2028-00001',
        );
        expect(database.execute).toHaveBeenCalledWith(expect.anything(), [
            DocumentKind.Receipt,
            'BON-2028-%',
        ]);
    });
});

describe('numbers that a restore may have lost', () => {
    it.each([
        [null, 'BON-2027-00100'],
        [41, 'BON-2027-00141'],
    ])('are passed over after %s', async (last, number) => {
        const database = databaseWith(last);
        await skipNumbers(database, DocumentKind.Receipt, JANUARY, 100);
        expect(database.execute).toHaveBeenLastCalledWith(
            expect.stringContaining('insert into "document"'),
            [
                expect.stringMatching(/^doc_/),
                number,
                DocumentKind.Receipt,
                'after-restore',
                JANUARY,
            ],
        );
    });
});
