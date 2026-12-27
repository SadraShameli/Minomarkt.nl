import type { Translated } from '@minomarkt/shared/translated';

import type { requests as source } from '~/lib/i18n/messages/nl/requests';

export const requests: Translated<typeof source> = {
    faults: {
        date: 'Tarihi gg/aa/yyyy olarak yaz.',
        dateTooEarly: 'Yarın veya sonrası için bir tarih seç.',
        email: 'Geçerli bir e-posta adresi yaz.',
        emailTooLong:
            'Bu e-posta adresi çok uzun. En fazla {maximum} karakterli bir adres kullan.',
        number: '1 veya daha büyük bir sayı yaz.',
        phone: 'Geçerli bir telefon numarası yaz.',
        required: '{field} alanı zorunlu.',
        tooLong: 'En fazla {maximum} karakter kullan.',
    },
    fields: {
        date: 'Tarih',
        email: 'E-posta adresi',
        message: 'Mesaj',
        name: 'Ad',
        people: 'Kişi sayısı',
        phone: 'Telefon',
        wishes: 'İstekler',
    },
    hints: {
        date: 'gg/aa/yyyy',
        email: 'E-posta adresin',
        wishes: 'Örn. saat, yemekler, alerjiler',
    },
    privacy:
        'Bilgilerini yalnızca seninle iletişim kurmak için kullanırız. <link>Gizlilik politikamıza</link> bak.',
    refused: {
        notSent: 'Gönderilemedi. Tekrar dene ya da bizi ara.',
        signupCancelled: 'Kaydın tamamlanmadı. Kaydolmak istersen bize ulaş.',
        signupFailed: 'Kayıt tamamlanamadı. Daha sonra tekrar dene.',
        tooMany: 'Çok fazla istek gönderildi. Daha sonra tekrar dene.',
    },
    send: {
        catering: 'Talebi gönder',
        contact: 'Gönder',
        newsletter: 'Kaydol',
    },
    thanks: {
        catering: 'Seni en kısa sürede arayacağız.',
        contact: 'Sana en kısa sürede dönüş yapacağız.',
        newsletter:
            'Neredeyse tamam! Sana gönderdiğimiz e-postadaki bağlantıya tıkla. Zaten listede misin? O zaman e-posta gelmez, bir şey yapman gerekmez.',
        title: 'Teşekkürler!',
        waiting:
            'Kaydını aldık. Onay bağlantısının olduğu e-posta daha sonra gelecek. Bugün yoğunsak e-posta yarın gelir.',
    },
};
