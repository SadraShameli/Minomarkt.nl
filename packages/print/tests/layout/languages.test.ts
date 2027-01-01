import { receiptFileName, receiptPage } from '@minomarkt/print/layout/render';
import { forgetPersonOf } from '@minomarkt/print/receipt/build-receipt';
import { receiptTextsIn } from '@minomarkt/print/texts/index';
import { directionOf, Locale, LOCALES } from '@minomarkt/shared/values/locale';
import { DocumentKind, PaperLayout } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { inventOrder, inventReceipt, PAPER, SOUP } from '../samples.ts';

const ISOLATES = /[\u2066-\u2069]/g;
const TAGS = /<[^>]*>/g;
const NUMBERS = /\d+/g;

const INVOICE = inventReceipt(
    inventOrder([SOUP], { note: 'Zonder ui', openCents: 340 }),
    {
        buyer: {
            company: 'Voorbeeld Kantoor B.V.',
            street: 'Voorbeeldweg 2',
            postcode: '1825 TL',
            city: 'Voorbeeldstad',
            vat: 'NL000000000B01',
            reference: null,
        },
        kind: DocumentKind.Invoice,
        replaces: { madeOn: PAPER.madeOn, number: 'FACTUUR-2027-00001' },
    },
);

function wordsOf(page: string): string {
    return page
        .slice(page.indexOf('<body'))
        .replace(TAGS, ' ')
        .replace(ISOLATES, '');
}

describe.each(LOCALES)('a receipt on A4 in %s', (locale) => {
    const page = receiptPage(INVOICE, PaperLayout.A4, locale);
    const words = wordsOf(page);
    const texts = receiptTextsIn(locale);

    it('names a later document by kind and order day', () => {
        const later = {
            ...INVOICE,
            orderedAt: '2026-05-18T22:30:00.000Z',
            madeOn: '2026-12-28T10:00:00.000Z',
        };
        const name = receiptFileName(later, PaperLayout.A4, locale);
        expect(name).toContain('-2026-05-19-');
        expect(name).toContain(texts.order.toLocaleLowerCase(locale));
        expect(name).not.toContain('2026-12-28');
        expect(receiptPage(later, PaperLayout.A4, locale)).toContain(
            `<title>${name}</title>`,
        );
    });

    it('distinguishes every document in a download', () => {
        const names = Object.values(DocumentKind).map((kind) =>
            receiptFileName({ ...INVOICE, kind }, PaperLayout.A4, locale),
        );
        expect(new Set(names).size).toBe(names.length);
        if (locale === Locale.Persian) {
            expect(names).toEqual(
                expect.arrayContaining([
                    expect.stringContaining('-رسید-'),
                    expect.stringContaining('-فاکتور-'),
                    expect.stringContaining('-رسید-بازپرداخت-'),
                ]),
            );
        }
    });

    it('says its language and direction', () => {
        expect(page).toContain(
            `<html dir="${directionOf(locale)}" lang="${locale}">`,
        );
    });

    it('has its own words, and the Dutch ones of the law', () => {
        for (const text of [
            texts.documents.invoice,
            texts.orderedOn,
            texts.date,
            texts.total,
            texts.vatInside,
            texts.payStates.partPaid,
            'Factuur',
            'Totaal',
            'Btw-nummer',
            'KvK',
        ]) {
            expect(words).toContain(text);
        }
    });

    it('changes no amount and no number', () => {
        const dutch = wordsOf(receiptPage(INVOICE, PaperLayout.A4));
        expect(words.match(NUMBERS)?.toSorted()).toEqual(
            dutch.match(NUMBERS)?.toSorted(),
        );
    });

    it('is Dutch on the printer of the shop', () => {
        expect(receiptPage(INVOICE, PaperLayout.Thermal, locale)).toBe(
            receiptPage(INVOICE, PaperLayout.Thermal),
        );
    });
});

it.each([Locale.Arabic, Locale.Persian])(
    'keeps an address and a phone number in their own order in %s',
    (locale) => {
        const page = receiptPage(INVOICE, PaperLayout.A4, locale);
        expect(page).toContain(
            '\u2066Voorbeeldweg 2, 1825 TL Voorbeeldstad\u2069',
        );
        expect(page).toContain('\u2066+31600000000\u2069');
        expect(page).toContain('\u2066#1234\u2069');
        expect(page).toContain('\u206617:00\u00A0-\u00A017:15\u2069');
    },
);

it('translates what stands in Dutch in a saved receipt', () => {
    const page = receiptPage(
        forgetPersonOf(INVOICE),
        PaperLayout.A4,
        Locale.German,
    );
    expect(page).toContain(receiptTextsIn(Locale.German).erased);
    expect(page).not.toContain('Verwijderd');
});
