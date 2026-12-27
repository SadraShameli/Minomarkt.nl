import { DocumentKind } from '@minomarkt/shared/values/order';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ReceiptLinks } from '~/features/receipt';

const MADE = '2027-01-09T14:06:00.000Z';

function receipt(id: string, kind: DocumentKind) {
    return { id, kind, madeOn: MADE, number: `NUMMER-${id}` };
}

function show(
    receipts: Parameters<typeof ReceiptLinks>[0]['order']['receipts'],
    receivedAt: string | null = MADE,
): (string | null)[] {
    render(<ReceiptLinks order={{ number: '1234', receipts, receivedAt }} />);
    return screen
        .queryAllByRole('link')
        .map((link) => link.getAttribute('href'));
}

describe('the links to a receipt', () => {
    it('go to the newest receipt', () => {
        expect(show([receipt('one', DocumentKind.Receipt)])).toEqual([
            '/afrekenen/bestelling-ontvangen/1234/bon/',
        ]);
        expect(
            screen.getByRole('link', { name: /^Bon bekijken/ }),
        ).toBeDefined();
    });

    it('also give every refund and the newest invoice', () => {
        const links = show([
            receipt('one', DocumentKind.Receipt),
            receipt('two', DocumentKind.RefundReceipt),
            receipt('three', DocumentKind.RefundReceipt),
            receipt('four', DocumentKind.Invoice),
        ]);
        expect(links.map((link) => link?.split('document=', 2)[1])).toEqual([
            undefined,
            'two',
            'three',
            'four',
        ]);
    });

    it('are not there while the order waits for payment', () => {
        expect(show([], null)).toEqual([]);
    });
});
