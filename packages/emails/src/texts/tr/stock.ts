import type { stock as source } from '@minomarkt/emails/texts/nl/stock';
import type { Translated } from '@minomarkt/shared/translated';

export const stock: Translated<typeof source> = {
    back: {
        button: 'Yemeğe bak',
        subject: 'Yine sipariş edilebilir: {dish}',
        text: 'İyi haber: bu yemeği yine sipariş edebilirsin.',
        title: 'Yine sipariş edilebilir',
    },
    confirm: {
        button: 'Onayla',
        expiry: 'Bu bağlantı {period} daha geçerli.',
        subject: 'Stok bildirimini onayla: {dish}',
        text: 'Bu yemek yeniden geldiğinde haber verelim mi? O zaman e-posta adresini onayla.',
        title: 'Stok bildirimini onayla',
        why: 'Bu e-postayı alıyorsun çünkü birisi bu adresle stok bildirimi istedi. Bu sen değil miydin? Bu e-postalar gelmeye devam ederse bize ulaş.',
    },
    confirmed: {
        subject: 'Stok bildirimin açık: {dish}',
        text: 'Bu yemeği yeniden sipariş edebileceğin zaman sana haber vereceğiz.',
        title: 'Stok bildirimin açık',
    },
    stop: 'Bu e-postayı alıyorsun çünkü bu adresle stok bildirimi istedin. Artık istemiyor musun? <link>Bildirimi kapat</link>',
};
