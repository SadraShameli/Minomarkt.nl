import { inventShort } from '@minomarkt/medusa/tests/telegram/invent-short';
import { describe, expect, it } from 'vitest';

import { contactLine, customerNoteLines } from '~/telegram/card-lines';
import { orderListLine } from '~/telegram/order-list';

const PHONE = '+31200001042';

function contactOf(firstName: string, lastName: string) {
    return contactLine({
        contact: { email: null, firstName, lastName, phone: PHONE },
    });
}

describe('what a customer wrote in Arabic letters', () => {
    it('stands apart from the phone number after it', () => {
        expect(contactOf('نور', 'مثال')).toBe(
            `\u2068نور مثال\u2069 · ${PHONE} · Geen e-mailadres`,
        );
        expect(contactOf('Noor', 'Voorbeeld')).toBe(
            `Noor Voorbeeld · ${PHONE} · Geen e-mailadres`,
        );
    });

    it('stands apart from the amount in a list', () => {
        const line = orderListLine(
            inventShort(1042, undefined, { name: 'نور مثال' }),
        );
        expect(line).toContain(' · \u2068نور م.\u2069 · €10,90');
    });

    it('keeps the full stop of every line of a note', () => {
        const [line] = customerNoteLines({
            notes: [
                {
                    at: '2027-01-09T10:00:00.000Z',
                    fromCustomer: true,
                    id: 'ordnote_1',
                    person: null,
                    text: 'بدون بصل.\nBel even.',
                    visibleToCustomer: true,
                },
            ],
        });
        expect(line).toContainEqual(
            expect.objectContaining({
                text: '\u2068بدون بصل.\u2069\nBel even.',
            }),
        );
    });
});
