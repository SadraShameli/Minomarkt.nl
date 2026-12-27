import type { receipts as source } from '@minomarkt/emails/texts/nl/receipts';
import type { Translated } from '@minomarkt/shared/translated';

export const receipts: Translated<typeof source> = {
    date: 'Data',
    number: 'Numer paragonu',
    open: 'Zobacz paragon',
    partRefunded: {
        subject: 'Zwrot części kwoty za zamówienie w {shop}, nr {number}',
        text: 'Zwróciliśmy Ci część kwoty za zamówienie w {shop}.',
    },
    receipt: {
        subject: 'Paragon za zamówienie {number}',
        text: 'Oto Twoje zakupy u nas:',
        title: 'Twój paragon',
    },
    refunded: {
        subject: 'Zwrot za zamówienie w {shop}, nr {number}',
        text: 'Zwróciliśmy Ci pieniądze za zamówienie w {shop}.',
    },
    refundedTotal: 'Zwrot z VAT',
    total: 'Razem z VAT',
    vat: 'VAT {rate}',
    vatNumber: 'NIP {number}',
    vatOnDeposit: 'VAT {rate} od kaucji',
};
