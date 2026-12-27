import type { sms as source } from '@minomarkt/emails/texts/nl/sms';
import type { Translated } from '@minomarkt/shared/translated';

export const sms: Translated<typeof source> = {
    cancelled:
        '{shop} siparişin {number} iptal edildi. Soruların mı var? Ara: {phone}.',
    confirmed:
        '{shop} siparişin {number} alındı. Teslim alma: {moment}. Siparişin: {link}',
    delayed:
        '{shop} siparişin {number} biraz gecikecek. Yeni teslim alma saati: {time}. Beklettiğimiz için üzgünüz!',
    greeting: 'Merhaba {name}!',
    greetingWithoutName: 'Merhaba!',
    late: 'Sipariş {number} için ödemen geldi ama teslim alma saatin geçmişti. Bizi ara: {phone}.',
    moment: '{day}, {time}',
    noMoment: 'henüz belli değil',
    note: '{shop}, sipariş {number} hakkında:',
    noteRest: '... Devamı için bizi ara: {phone}',
    ready: '{shop} siparişin {number} hazır, seni bekliyor.',
    unpaid: 'Ödeme tamamlanamadığı için sipariş {number} iptal edildi. Hesabından para çekilmedi.',
};
