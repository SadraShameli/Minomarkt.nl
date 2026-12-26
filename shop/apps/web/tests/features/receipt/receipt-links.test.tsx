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
    accessKey: string | null = 'geheim',
    receivedAt: string | null = MADE,
): (string | null)[] {
    render(
        <ReceiptLinks
            accessKey={accessKey}
            order={{ number: '1234', receipts, receivedAt }}
        />,
    );
    return screen
        .queryAllByRole('link')
        .map((link) => link.getAttribute('href'));
}

describe('the links to a receipt', () => {
    it('go to the newest receipt with the private key', () => {
        expect(show([receipt('one', DocumentKind.Receipt)])).toEqual([
            '/afrekenen/order-received/1234/bon/?key=geheim',
        ]);
        expect(
            screen.getByRole('link', { name: /^Bon bekijken/ }),
        ).toBeDefined();
    });

    it('need no key in the account', () => {
        expect(show([], null)).toEqual(['/afrekenen/order-received/1234/bon/']);
    });

    it('also give every refund and the newest invoice', () => {
        const links = show(
            [
                receipt('one', DocumentKind.Receipt),
                receipt('two', DocumentKind.RefundReceipt),
                receipt('three', DocumentKind.RefundReceipt),
                receipt('four', DocumentKind.Invoice),
            ],
            null,
        );
        expect(links.map((link) => link?.split('document=')[1])).toEqual([
            undefined,
            'two',
            'three',
            'four',
        ]);
    });

    it('are not there while the order waits for payment', () => {
        expect(show([], 'geheim', null)).toEqual([]);
    });
});
