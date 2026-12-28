import type { review as source } from '@minomarkt/emails/texts/nl/review';
import type { Translated } from '@minomarkt/shared/translated';

export const review: Translated<typeof source> = {
    dish: 'Değerlendir: {dish}',
    google: 'Deneyimini Google’da da paylaşmak ister misin? Başkalarının bizi bulmasına yardımcı olur.',
    googleButton: 'Google’da yorum yaz',
    question: 'Nasıl bulduğunu bize anlatır mısın?',
    stop: 'Bu e-postayı bizden bir sipariş teslim aldığın için alıyorsun. Değerlendirme isteği almak istemiyor musun? <link>Listeden çık</link>',
    subject: 'Siparişin nasıldı? ({number})',
    text: 'Bizden sipariş verdiğin için teşekkürler. Tadını beğendin mi, çok merak ediyoruz.',
};
