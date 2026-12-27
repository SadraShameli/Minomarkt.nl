import type { Translated } from '@minomarkt/shared/translated';

import type { link as source } from '~/lib/i18n/messages/nl/link';

export const link: Translated<typeof source> = {
    dead: {
        addressChange:
            'Bu bağlantı çalışmıyor. Yeni e-posta adresini tekrar gir.',
        addressChangeUsed:
            'Bu bağlantı zaten kullanıldı. E-posta adresini bilgilerinde görebilirsin.',
        addressUndo: 'Bu bağlantı çalışmıyor. Bir sorun mu var? Bize ulaş.',
        contact: 'Bize ulaş',
        details: 'Bilgilerine git',
        myAccount: 'Hesabım',
        newPassword: 'Yeni şifre iste',
        other: 'Bu bağlantı geçersiz ya da zaten kullanıldı. Yenisini iste.',
        signInExpired: 'Bu giriş bağlantısının süresi doldu. Yenisini iste.',
        signInUnknown:
            'Bu giriş bağlantısı geçersiz ya da zaten kullanıldı. Yenisini iste.',
        signInUsed: 'Bu giriş bağlantısı zaten kullanıldı. Yenisini iste.',
        title: 'Bu bağlantı çalışmıyor',
    },
    done: {
        addressChanged: 'E-posta adresin değiştirildi.',
        byHand: 'Tüm cihazlardan çıkış yapıldı, ama eski e-posta adresini geri yükleyemedik. Lütfen bize ulaş.',
        copy: 'Talebin onaylandı. Kopyan hazır olunca sana e-posta göndereceğiz.',
        erase: 'Talebin onaylandı. Hesabını siliyoruz ve bitince sana e-posta göndereceğiz.',
        eraseLater:
            'Talebin onaylandı. Hâlâ devam eden bir siparişin var. Tamamlanınca hesabını sileceğiz.',
    },
    kinds: {
        addressChange: {
            button: 'Onayla',
            text: 'Hesabının yeni e-posta adresi bu olacak:',
            title: 'E-posta adresini onayla',
        },
        addressUndo: {
            button: 'Bu ben değildim',
            text: 'Eski e-posta adresini geri yükleyip tüm cihazlardan çıkış yapacağız. Sonra yeni bir şifre seçersin.',
            title: 'Bu sen değil miydin?',
        },
        claim: {
            button: 'Onayla',
            text: 'Bu adresi onayladığında önceki siparişlerini hesabına ekleyeceğiz:',
            title: 'E-posta adresini onayla',
        },
        copy: {
            button: 'Kopya iste',
            text: 'Hesabındaki verilerin bir kopyasını istiyorsun.',
            title: 'Verilerinin kopyası',
        },
        erase: {
            button: 'Hesabı sil',
            text: 'Hesabını sileceğiz. Bu geri alınamaz. Vergi mevzuatı gereği sipariş tutarlarını ve sipariş ettiğin yemeklerin listesini adın ve iletişim bilgilerin olmadan 7 yıl saklarız.',
            title: 'Hesabı sil',
        },
        newAccount: {
            button: 'Hesap oluştur',
            text: 'Hesap şu adres için oluşturuluyor:',
            title: 'Hesap oluştur',
        },
        signIn: {
            button: 'Giriş yap',
            text: 'Şu adresle giriş yapıyorsun:',
            title: 'Giriş yap',
        },
    },
    privacy:
        'Verilerinle ne yaptığımızı <link>gizlilik politikamızda</link> okuyabilirsin.',
    signInFirst: {
        text: 'Yeni e-posta adresini yalnızca değişikliği istediğin hesaba giriş yaptığında onaylayabilirsin. Bu bağlantıyı zaten giriş yaptığın cihazda aç. Ya da burada şimdiye kadar kullandığın e-posta adresiyle giriş yap ve ardından e-postadaki bağlantıya bir kez daha tıkla. Bunu sen istemedin mi? O zaman bir şey yapmana gerek yok: hiçbir şey değişmez.',
        title: 'Önce giriş yap',
    },
    signingIn: 'Giriş yapılıyor',
    signingInAs: '<strong>{email}</strong> olarak giriş yapılıyor',
    toAccount: 'Hesabına git',
};
