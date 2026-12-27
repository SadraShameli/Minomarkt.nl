import type { ClaimedJob } from '@minomarkt/shared/shapes/print-connector';
import { PaperLayout } from '@minomarkt/shared/values/order';
import { PNG } from 'pngjs';

export const JOB: ClaimedJob = {
    attempt: 1,
    cssUrl: 'https://winkel.example.test/print/receipt-thermal.css',
    data: {
        brand: 'Verzonnen Grill',
        createdLabel: '9 januari 2027, 17:30',
        fees: [{ amount: '€0,83', label: 'Btw 9%' }],
        i18n: { totalLabel: 'Totaal' },
        items: [
            {
                amount: '€10,00',
                meta: [{ key: 'Saus', value: 'Knoflook' }],
                name: 'Verzonnen soep',
                qty: 2,
            },
        ],
        note: '',
        number: '1024',
        rows: [{ label: 'Naam', value: 'Noor Verzonnen' }],
        total: '€10,00',
    },
    html: '<html><head></head><body></body></html>',
    id: '6f0f7c52-6b2e-4c39-9d0a-5a1f0c0de001',
    layout: PaperLayout.Thermal,
    leaseToken: 'a'.repeat(64),
    leaseUntil: 1_800_000_000,
    receiptHash: 'b'.repeat(64),
};

export function inventPicture(
    width: number,
    height: number,
    greyAt: (column: number, row: number) => number,
): Buffer {
    const picture = new PNG({ height, width });
    for (let dot = 0; dot < width * height; dot += 1) {
        const grey = greyAt(dot % width, Math.floor(dot / width));
        picture.data.set([grey, grey, grey, 255], dot * 4);
    }
    return PNG.sync.write(picture);
}
