import {
    receiptFileName,
    receiptPage,
    testPage,
    withPrintWindow,
    withStylesheet,
} from '@minomarkt/print/layout/render';
import { DocumentKind, PaperLayout } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    inventAmounts,
    inventLine,
    inventOrder,
    inventReceipt,
    PAPER,
} from '../samples.ts';

const CODE = '<script>alert(1)</script>';
const PAPERS = Object.values(PaperLayout);

describe.each(PAPERS)('a receipt on %s', (paper) => {
    it('shows code in a name and a note as text', () => {
        const page = receiptPage(
            inventReceipt(
                inventOrder([inventLine(CODE, [inventAmounts('a', 109, 9)])], {
                    note: `${CODE}</head>`,
                }),
            ),
            paper,
        );
        expect(page).not.toContain('<script');
        expect(page.match(/<\/head>/g)).toHaveLength(1);
        expect(page).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    });

    it('has everything a receipt must show', () => {
        const page = receiptPage(inventReceipt(), paper);
        for (const text of [
            'Voorbeeldzaak',
            '#1234',
            'BON-2027-00001',
            'Voorbeeld Eten B.V.',
            'NL000000000B00',
            'Linzensoep',
            'Zonder btw',
            'Totaal',
        ]) {
            expect(page).toContain(text);
        }
    });

    it('names what is still to be paid under the total', () => {
        const page = receiptPage(
            inventReceipt(
                inventOrder(
                    [inventLine('Soep', [inventAmounts('a', 1090, 90)])],
                    {
                        openCents: 340,
                    },
                ),
            ),
            paper,
        );
        expect(page).toMatch(/Totaal.*Al betaald.*7,50.*Nog te betalen.*3,40/s);
    });

    it('goes to the connector without a style of its own', () => {
        const page = receiptPage(inventReceipt(), paper);
        expect(page).not.toMatch(/<style|<link|<script|https?:/);
    });

    it('gets the stylesheet to the letter, and prints when asked', () => {
        const css = "@page{margin:0}a::before{content:'$&'}";
        const page = withStylesheet(receiptPage(inventReceipt(), paper), css);
        expect(page).toContain(`<style>${css}</style></head>`);
        expect(withPrintWindow(page)).toContain('print();');
    });

    it('shows the buyer on an invoice', () => {
        const page = receiptPage(
            inventReceipt(undefined, {
                kind: DocumentKind.Invoice,
                number: 'FACTUUR-2027-00001',
                buyer: {
                    company: 'Voorbeeld Kantoor B.V.',
                    street: 'Voorbeeldweg 2',
                    postcode: '1234 AB',
                    city: 'Voorbeeldstad',
                    vat: null,
                    reference: 'Lunch',
                },
            }),
            paper,
        );
        expect(page).toContain('Voorbeeld Kantoor B.V.');
        expect(page).toContain('Lunch');
        expect(page).not.toContain('Btw-nummer klant');
    });

    it('can be a test', () => {
        const page = testPage(
            {
                brand: PAPER.seller.name,
                madeOn: new Date('2027-01-09T14:05:00.000Z'),
            },
            paper,
        );
        expect(page).toContain('Bonprinter werkt.');
        expect(page).toContain('TEST');
    });
});

describe('the name of a file', () => {
    it('is as it was', () => {
        const receipt = inventReceipt();
        expect(receiptFileName(receipt, PaperLayout.Thermal)).toBe(
            'minomarkt-bon-2027-01-09-bestelling-1234-80mm',
        );
        expect(receiptFileName(receipt, PaperLayout.A4)).toBe(
            'minomarkt-bon-2027-01-09-bestelling-1234-a4',
        );
    });
});
