import { randomUUID } from 'node:crypto';

import { connectorData } from '@minomarkt/print/receipt/connector-data';
import { ClaimAnswer } from '@minomarkt/shared/shapes/print-connector';
import { describe, expect, it } from 'vitest';

import { inventOrder, inventReceipt, PAPER, SOUP } from '../samples.ts';

const COLUMNS = 48;

function printedLines(rows: readonly (readonly [string, string])[]) {
    return rows.flatMap(([label, value]) => `${label}: ${value}`.split('\n'));
}

function printed(receipt = inventReceipt()): string[] {
    const { fees, rows } = connectorData(receipt);
    return printedLines([
        ...rows.map(({ label, value }) => [label, value] as const),
        ...fees.map(({ amount, label }) => [label, amount] as const),
    ]);
}

function withStreet(street: string) {
    return inventReceipt(inventOrder([SOUP]), {
        seller: { ...PAPER.seller, street },
    });
}

describe('the data for the connector', () => {
    it('is accepted by the schema of the connector', () => {
        const data = connectorData(inventReceipt());
        const answer = {
            job: {
                id: randomUUID(),
                attempt: 1,
                layout: 'thermal',
                leaseToken: 'a'.repeat(64),
                leaseUntil: 1_800_000_000,
                receiptHash: 'b'.repeat(64),
                html: '<html></html>',
                cssUrl: 'https://winkel.example.test/print/receipt-thermal.css',
                data,
            },
        };
        expect(ClaimAnswer.parse(answer)).toEqual(answer);
    });

    it('cuts a line of 49 characters at a space', () => {
        const rest = ', 1234 AB Voorbeeldstad';
        const label = 'Adres: ';
        const fits = 'S'.repeat(COLUMNS - label.length - rest.length - 2);
        expect(printed(withStreet(`${fits} 1`))).toContain(
            `${label}${fits} 1${rest}`,
        );
        const longer = printed(withStreet(`${fits}S 1`));
        expect(longer).toContain('Voorbeeldstad');
        expect(longer).toContain(`${label}${fits}S 1, 1234 AB`);
    });

    it('never makes a line wider than the text printer', () => {
        const lines = printed(
            inventReceipt(
                inventOrder([SOUP], {
                    contact: {
                        firstName: 'L'.repeat(100),
                        lastName: 'Lang '.repeat(20),
                        phone: '+31600000000',
                        email: null,
                    },
                }),
            ),
        );
        expect(
            Math.max(...lines.map(({ length }) => length)),
        ).toBeLessThanOrEqual(COLUMNS);
    });
});
