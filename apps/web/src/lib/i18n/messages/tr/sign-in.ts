import type { Translated } from '@minomarkt/shared/translated';

import type { signIn as source } from '~/lib/i18n/messages/nl/sign-in';

export const signIn: Translated<typeof source> = {
    benefits: {
        addresses: {
            text: 'Daha hızlı ödeme için birden fazla adres kaydet.',
            title: 'Adresler',
        },
        points: {
            text: 'Her siparişte Mino Puan kazan ve indirim için kullan.',
            title: 'Mino Puan',
        },
        saved: {
            text: 'En sevdiğin yemekleri kaydet, sonra hemen bulup sipariş et.',
            title: 'Favoriler',
        },
        title: 'Hesabınla',
    },
    card: {
        forgotten: 'Şifreni mi unuttun?',
        google: 'Google ile devam et',
        next: 'Devam et',
        nextText:
            'Giriş yapman ya da hesap oluşturman için sana e-postayla bir bağlantı göndereceğiz.',
        orByEmail: 'ya da e-posta adresinle',
        password: 'Şifre',
        signIn: 'Giriş yap',
        stay: 'Oturumum açık kalsın',
        title: 'Giriş yap ya da hesap oluştur',
        withLink: 'E-postayla bağlantı mı istersin?',
        withPassword: 'Şifreyle mi girmek istersin?',
    },
    errors: {
        currentPassword: 'Mevcut şifreni gir.',
        emailTooLong:
            'Bu e-posta adresi çok uzun. En fazla {maximum} karakterlik bir adres kullan.',
        passwordsDiffer: 'Şifreler aynı değil.',
        required: '{field} alanı zorunludur.',
        tooLong: 'En fazla {maximum} karakter kullan.',
        tooShort: 'En az {minimum} karakter kullan.',
    },
    needsScripts:
        'Hesabın için bu sayfada JavaScript gerekli. Aç ve tekrar dene.',
    newPassword: {
        ask: {
            button: 'Bağlantıyı gönder',
            text: 'E-posta adresini gir. Yeni şifre oluşturman için sana bir bağlantı gönderelim.',
            title: 'Şifremi unuttum',
        },
        changed: 'Şifren değiştirildi.',
        choose: {
            button: 'Şifreyi kaydet',
            password: 'Yeni şifre',
            repeated: 'Yeni şifreyi onayla',
            text: 'Hesabın için yeni bir şifre seç.',
            title: 'Yeni şifre belirle',
        },
        saved: {
            title: 'Şifre kaydedildi',
            toAccount: 'Hesabına git',
        },
        sent: 'Bu e-posta adresiyle bir hesap varsa, şifreni sıfırlaman için bir bağlantı göndeririz. E-posta gelmedi mi? Spam klasörüne bak ya da bize ulaş.',
        undone: {
            cancelled:
                'Değişiklik iptal edildi ve tüm cihazlardan çıkış yapıldı. Şimdi yeni bir şifre seç.',
            confirmed:
                'E-posta adresin onaylandı. Eski şifren artık çalışmıyor. Yeni bir şifre seç.',
            putBack:
                'Hesabında eski e-posta adresin yeniden geçerli oldu ve tüm cihazlardan çıkış yapıldı. Şimdi yeni bir şifre seç.',
        },
    },
    sent: {
        back: 'Girişe dön',
        text: 'Devam etmek için e-postadaki bağlantıya tıkla. E-posta gelmedi mi? Spam klasörüne bak ya da bize ulaş.',
        title: 'E-postana bak',
    },
    sessionEnded:
        'Bu arada oturumun kapanmış. Giriş yap, kaldığın yerden devam et.',
    title: 'Hesabım',
};
