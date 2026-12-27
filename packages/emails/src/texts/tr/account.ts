import type { account as source } from '@minomarkt/emails/texts/nl/account';
import type { Translated } from '@minomarkt/shared/translated';

export const account: Translated<typeof source> = {
    changeConfirm: {
        expiry: 'Bu bağlantı {period} geçerlidir ve bir kez çalışır.',
        text: 'Bu e-posta adresini {shop} hesabında kullanmak için aşağıdaki düğmeye tıkla. Bunu giriş yaptığın cihazda yap. O zamana kadar eski adresin geçerli.',
        title: 'Yeni e-posta adresini onayla',
    },
    changed: {
        help: 'Bu sen değil miydin? O zaman bize ulaş: <phone></phone> veya <email></email>.',
        text: 'Hesabının e-posta adresi değiştirildi.',
        title: 'E-posta adresin değiştirildi',
    },
    changeNotice: {
        button: 'Bu ben değildim',
        expiry: 'Bu düğmeyle eski e-posta adresini geri alırsın, adres değişmiş olsa bile. Düğme {period} geçerlidir ve bir kez çalışır.',
        text: '{shop} hesabının e-posta adresinin {email} olarak değiştirilmesi istendi. Bu sen miydin? O zaman bir şey yapmana gerek yok.',
        title: 'E-posta adresin değiştiriliyor',
    },
    confirm: {
        button: 'E-posta adresini onayla',
        ignore: 'Bu e-postayı dikkate almayabilirsin.',
        subject: '{shop} için e-posta adresini onayla',
        text: '{email} adresinin senin olduğunu onayladığında önceki siparişlerini hesabına ekleyeceğiz.',
        title: 'E-posta adresini onayla',
    },
    created: {
        button: 'Şifreni belirle',
        link: 'Hesabımı gör',
        subject: '{shop} hesabın oluşturuldu!',
        text: '{shop} hesabı oluşturduğun için teşekkürler.',
        title: '{shop} ailesine hoş geldin',
    },
    linkExpiry: 'Bu bağlantı {period} geçerlidir ve bir kez çalışır.',
    passwordChanged: {
        help: 'Bu sen değil miydin? O zaman hemen bize ulaş.',
        text: '{shop} hesabının şifresi değiştirildi.',
        title: 'Şifren değiştirildi',
    },
    passwordReset: {
        button: 'Yeni şifre belirle',
        subject: '{shop} için şifreni sıfırla',
        text: '{shop} hesabın için yeni bir şifre istendi.',
        title: 'Şifreni sıfırla',
    },
};
