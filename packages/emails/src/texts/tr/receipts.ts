import type { receipts as source } from '@minomarkt/emails/texts/nl/receipts';
import type { Translated } from '@minomarkt/shared/translated';

export const receipts: Translated<typeof source> = {
    date: 'Düzenleme tarihi',
    difference: {
        subject: '{shop} siparişindeki farkın iade fişi, sipariş no. {number}',
        text: '{shop} siparişin değişti. Bu, sana iade ettiğimiz farkın fişi.',
    },
    number: 'Fiş numarası',
    open: 'Fişi gör',
    partRefunded: {
        subject: '{shop} sipariş tutarının bir kısmı iade edildi, no. {number}',
        text: '{shop} sipariş tutarının bir kısmı iade edildi.',
    },
    receipt: {
        subject: 'Sipariş {number} için fişin',
        text: 'Bizden aldıkların:',
        title: 'Fişin',
    },
    refunded: {
        subject: '{shop} siparişinin parası iade edildi, no. {number}',
        text: '{shop} siparişinin parası iade edildi.',
    },
    refundedTotal: 'KDV dahil iade',
    total: 'KDV dahil toplam',
    vat: 'KDV {rate}',
    vatNumber: 'KDV no.',
    vatOnDeposit: 'Depozito için KDV {rate}',
};
