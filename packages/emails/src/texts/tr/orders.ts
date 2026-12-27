import type { orders as source } from '@minomarkt/emails/texts/nl/orders';
import type { Translated } from '@minomarkt/shared/translated';

export const orders: Translated<typeof source> = {
    cancelled: {
        subject: 'Sipariş {number} iptal edildi',
        text: '{number} numaralı siparişin iptal edildi. Soruların mı var? Bize ulaş, seve seve yardımcı oluruz.',
        title: 'Siparişin iptal edildi',
    },
    cancelledShort: {
        subject: '{number} numaralı siparişin iptal edildi',
        text: 'Haberin olsun: {number} numaralı siparişin iptal edildi.',
        title: 'Sipariş iptal edildi: no. {number}',
    },
    confirmed: {
        late: 'Sipariş {number} ödendi, yeni bir teslim alma saati için bizi ara',
        lateText:
            'Ödemen bize ulaştı ama teslim alma saatin geçmişti. Bizi {phone} numarasından ara, birlikte yeni bir saat belirleyelim.',
        noMoment: 'henüz belli değil',
        subject: 'Sipariş {number} alındı, teslim alma: {moment}',
        text: '{shop} siparişin için teşekkürler. Siparişini aldık, hemen başlıyoruz.',
    },
    details: {
        subject: '{shop} siparişinin bilgileri: {number}',
        text: '{date} tarihli siparişinin bilgileri:',
        title: 'Sipariş bilgileri: {number}',
    },
    finished: {
        subject: 'Siparişin tamamlandı: {number}',
        text: 'Siparişinle ilgili her şey tamam.',
        title: 'Siparişin tamamlandı',
    },
    note: {
        subject: '{shop} siparişinle ilgili bir not var',
        text: 'Siparişine bir not ekledik:',
        title: 'Siparişinle ilgili bir not var',
    },
    ready: {
        subject: 'Sipariş {number} teslime hazır',
        text: 'Güzel haber: siparişin hazır, seni bekliyor.',
        title: 'Siparişin hazır',
    },
    received: {
        subject: '{shop} siparişin bize ulaştı!',
        text: '{number} numaralı siparişini aldık, şimdi üzerinde çalışıyoruz.',
    },
    reminder: {
        subject: 'Bugün {time} → {number} numaralı siparişini teslim al',
        subjectWithoutTime: 'Bugün → {number} numaralı siparişini teslim al',
        text: 'Küçük bir hatırlatma: siparişini bugün teslim alıyorsun. Hazır olur olmaz sana haber veririz.',
        title: 'Hatırlatma: bugün teslim alma günün',
    },
    thanks: 'Siparişin için teşekkürler',
    withdrawal: {
        askedOn: 'Talep tarihi',
        next: 'Talebine bakıp sonraki adımlar ve sana iade edilecek para hakkında seninle iletişime geçeceğiz.',
        subject: 'Sipariş {number} için talebini aldık',
        text: 'Bu siparişten cayma talebini aldık.',
        title: 'Talebini aldık',
    },
};
