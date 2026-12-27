import type { requests as source } from '@minomarkt/emails/texts/nl/requests';
import type { Translated } from '@minomarkt/shared/translated';

export const requests: Translated<typeof source> = {
    newsletter: {
        button: 'Evet, kaydet',
        subject: 'Bülten kaydını onayla',
        text: 'Bültenimizi almak istemene sevindik! Kaydını onaylamak için düğmeye tıkla.',
        title: 'Son bir tık',
    },
    received: {
        closing: 'Sevgiler,',
        preview: '{shop} için yazdığın mesaja teşekkürler.',
        subject: 'Mesajını aldık',
        text: '{shop} için yazdığın mesaja teşekkürler. Mesajın bize ulaştı, en kısa sürede sana dönüş yapacağız.',
    },
};
