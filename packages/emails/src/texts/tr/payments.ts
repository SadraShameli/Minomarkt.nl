import type { payments as source } from '@minomarkt/emails/texts/nl/payments';
import type { Translated } from '@minomarkt/shared/translated';

export const payments: Translated<typeof source> = {
    amount: 'Tutar',
    difference: {
        amount: 'Sana iade ettiğimiz fark',
        subject:
            '{shop} siparişin değişti (sipariş no. {number}). Sana {amount} iade ediyoruz.',
        text: 'Siparişin değişti. Aradaki farkı sana iade ediyoruz: {amount}.',
        title: 'Farkı sana iade ediyoruz: sipariş {number}',
    },
    failed: {
        subject: '{shop} siparişinin ödemesi tamamlanamadı',
        text: 'Maalesef siparişinin ödemesi tamamlanamadı. Aşağıdaki düğmeyle tekrar dene.',
        title: 'Üzgünüz, ödemen tamamlanamadı',
    },
    link: {
        changed:
            'Siparişin değişti. Farkı aşağıdaki bağlantıdan veya teslim alırken öde:',
        changedSubject:
            '{shop} siparişin değişti (sipariş no. {number}). Ödemen gereken tutar: {amount}',
        changedTitle: 'Ödemen gereken tutar: sipariş {number}',
        text: 'Senin için bir sipariş oluşturduk. Hazır olduğunda aşağıdaki bağlantıdan öde:',
    },
    onHold: 'Siparişini aldık. Ödemen onaylanır onaylanmaz hazırlamaya başlıyoruz.',
    partRefunded: {
        subject: '{shop} sipariş tutarının bir kısmı iade edildi: {number}',
        text: 'Sipariş tutarının bir kısmı iade edildi. Ayrıntıları aşağıda bulabilirsin.',
        title: 'Kısmi iade: sipariş {number}',
    },
    pay: 'Siparişi öde',
    refunded: {
        subject: '{shop} siparişinin parası iade edildi: {number}',
        text: 'Siparişinin parası iade edildi. Ayrıntıları aşağıda bulabilirsin.',
        title: 'Sipariş tutarı iade edildi: {number}',
    },
    returned: {
        subject: 'Sana para iade ediyoruz: {amount}',
        text: 'Senden bir ödeme fazla aldık. {amount} hesabına geri gönderiliyor.',
        title: 'Paranı iade ediyoruz',
    },
    unpaid: {
        stillFree:
            'Teslim alma saatin hâlâ boş mu? <link>Bu siparişi şimdi öde</link>',
        subject: 'Ödeme tamamlanamadı, sipariş {number} iptal edildi',
        text: 'Ödeme tamamlanamadığı için {number} numaralı siparişi iptal ettik. Hesabından para çekilmedi.',
        title: 'Ödemen tamamlanamadı',
    },
};
