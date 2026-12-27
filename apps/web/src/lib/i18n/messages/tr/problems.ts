import type { Translated } from '@minomarkt/shared/translated';

import type { problems as source } from '~/lib/i18n/messages/nl/problems';

export const problems: Translated<typeof source> = {
    account: {
        addressInUse:
            'Bu e-posta adresi başka bir hesaba ait. E-posta adresin değişmedi.',
        addressInUseGoogle:
            'Bu e-posta adresiyle zaten bir hesap var. E-postayla gelen bağlantıyla giriş yap, sonra bilgilerinden Google’ı bağla.',
        askLater: 'Çok fazla istek geldi. Daha sonra tekrar dene.',
        deadLink: 'Bu bağlantı geçersiz ya da zaten kullanıldı. Yenisini iste.',
        googleInUse: 'Bu Google hesabı başka bir hesaba ait.',
        googleUnconfirmed: 'Google bize onaylı bir e-posta adresi vermedi.',
        messageOff: 'Bu e-postayı şu anda gönderemiyoruz. Lütfen bize ulaş.',
        messageOffSignIn:
            'Şu anda giriş bağlantısı gönderemiyoruz. Şifrenle ya da Google ile giriş yap.',
        noMailToday:
            'Bugün artık hesap e-postası gönderemiyoruz. Yarın tekrar dene.',
        noMailTodayPassword:
            'Bugün neredeyse hiç hesap e-postası gönderemiyoruz. E-posta gelmezse yarın tekrar dene.',
        noMailTodaySignIn:
            'Bugün sana giriş bağlantısı gönderemiyoruz. Şifrenle ya da Google ile giriş yap veya yarın tekrar dene.',
        otherCustomer:
            'Bu arada başka bir hesapla giriş yapmışsın. Hiçbir şey kaydedilmedi.',
        passwordTooShort: 'En az {minimum} karakter kullan.',
        postcodeInvalid: 'Posta kodu geçersiz.',
        postcodeUnavailable:
            'Adres araması şu anda çalışmıyor. Sokağını ve şehrini kendin yaz.',
        postcodeUnknown: 'Adres bulunamadı.',
        signInFailed:
            'E-posta adresi ya da şifre yanlış. E-postayla gelen bir bağlantıyla ya da Google ile de giriş yapabilirsin.',
        signInFailedGoogle:
            'Google ile giriş olmadı. Tekrar dene ya da başka bir yol seç.',
        staffAddress: 'Çalışanlar için olan adresten giriş yap.',
        tooManySignIns:
            'Çok fazla giriş denemesi oldu. Birkaç dakika sonra tekrar dene.',
        wrongPassword: 'Bu şifre yanlış. Tekrar dene.',
    },
};
