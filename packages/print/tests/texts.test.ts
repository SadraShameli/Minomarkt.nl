import { receiptTextsIn } from '@minomarkt/print/texts/index';
import { messageFaults } from '@minomarkt/shared/tests/message-checks';
import { DEFAULT_LOCALE, LOCALES } from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

const dutch = receiptTextsIn(DEFAULT_LOCALE);

describe('the texts of a receipt', () => {
    it('are the same ones in every language', () => {
        const faults = messageFaults(dutch, receiptTextsIn);
        expect(faults.filter(({ key }) => key !== 'quantityHeading')).toEqual(
            [],
        );
    });

    it.each(LOCALES)('keep the Dutch word of the law in %s', (locale) => {
        const texts = receiptTextsIn(locale);
        for (const name of [
            'buyerVat',
            'deposit',
            'depositInside',
            'kvk',
            'refundTotal',
            'total',
            'vat',
            'vatAmount',
            'vatInside',
            'withoutVat',
        ] as const) {
            expect(texts[name]).toContain(dutch[name]);
        }
        for (const name of ['invoice', 'receipt', 'refundReceipt'] as const) {
            expect(texts.documents[name]).toContain(dutch.documents[name]);
        }
    });
});
