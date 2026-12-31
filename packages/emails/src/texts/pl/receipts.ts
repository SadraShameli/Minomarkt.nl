import type { receipts as source } from '@minomarkt/emails/texts/nl/receipts';
import type { Translated } from '@minomarkt/shared/translated';

export const receipts: Translated<typeof source> = {
    date: 'Data wystawienia',
    difference: {
        subject:
            'Potwierdzenie zwrotu różnicy za zamówienie w {shop}, nr {number}',
        text: 'Twoje zamówienie w {shop} zostało zmienione. To potwierdzenie zwrotu różnicy.',
    },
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
    vatNumber: 'Nr VAT',
    vatOnDeposit: 'VAT {rate} od kaucji',
};
