import type { Translated } from '@minomarkt/shared/translated';

import type { account as source } from '~/lib/i18n/messages/nl/account';

export const account: Translated<typeof source> = {
    addresses: {
        add: 'Yeni adres',
        back: 'Adreslere dön',
        cancel: 'Vazgeç',
        default: 'Varsayılan',
        defaultChanged: 'Varsayılan adres güncellendi.',
        edit: 'Düzenle',
        editNamed: 'Adresi düzenle: {name}',
        editTitle: 'Adresi düzenle',
        empty: 'Henüz adres yok',
        errors: {
            noNumber: 'Kapı numarası eksik.',
            phone: 'Geçerli bir telefon numarası gir.',
            postcode: '1234 AB gibi bir posta kodu gir.',
        },
        labels: {
            address_1: 'Sokak',
            address_2: 'Kapı numarası ve eki',
            address_name: 'Etiket (ör. Ev, İş)',
            city: 'Şehir',
            company: 'Şirket',
            first_name: 'Ad',
            last_name: 'Soyad',
            phone: 'Telefon',
            postal_code: 'Posta kodu',
        },
        makeDefault: 'Varsayılan yap',
        makeDefaultNamed: '{name} adresini varsayılan yap',
        remove: 'Sil',
        removed: 'Adres silindi.',
        removeNamed: 'Adresi sil: {name}',
        removeQuestion: 'Adres silinsin mi?',
        save: 'Adresi kaydet',
        saveChanges: 'Değişiklikleri kaydet',
        saved: 'Adres kaydedildi.',
        title: 'Adreslerim',
        useAsDefault: 'Varsayılan adres olarak kullan',
        why: 'Daha hızlı ödeme için birden fazla adres kaydet.',
    },
    allergens: {
        consent:
            'Evet, alerjenlerimin kaydedilmesini kabul ediyorum. Bunlar sağlık verileridir. Bu bilgileri yalnızca yemeklerde ve siparişlerinde bu alerjenler varsa seni uyarmak için kullanırız.',
        consentMissing: 'Önce onay ver, yoksa alerjenlerini kaydedemeyiz.',
        kept: 'Alerjenlerin kayıtlı kalacak.',
        no: 'Hayır, silin',
        question:
            'Daha önce şu alerjenlerden kaçınmak istediğini kaydettin: {names}. Bu alerjenleri içeren yemeklerde seni uyarıyoruz. Bunlar sağlık verileri olduğu için onayını istiyoruz. Onayını istediğin zaman tercihlerinden geri çekebilirsin.',
        questionTitle: 'Alerjenlerini kaydedebilir miyiz?',
        removed: 'Alerjenlerin silindi. Artık seni uyarmayacağız.',
        save: 'Alerjenleri kaydet',
        saved: 'Alerjenlerin kaydedildi.',
        signedOut: 'Oturumun kapanmış. Yeniden giriş yapıp bir daha dene.',
        text: 'Önerilerde ve siparişlerde senin için kaçınmamızı istediğin alerjenleri seç.',
        title: 'Alerjiler',
        withdraw: 'Onayı geri çek',
        yes: 'Evet, kalsın',
    },
    claim: {
        add: 'Hesabıma ekle',
        added: '{count, plural, one {Önceki {count} siparişin hesabına eklendi.} other {Önceki {count} siparişin hesabına eklendi.}}',
        found: 'E-posta adresinle verilmiş, henüz hesabına bağlı olmayan önceki siparişler bulduk.',
        linkSent:
            'Devam etmek için e-postadaki bağlantıya tıkla. E-posta gelmedi mi? Spam klasörüne bak ya da bize ulaş.',
        morePending:
            '{count, plural, one {Siparişini aldıktan sonra {count} Mino Puan daha eklenecek.} other {Siparişini aldıktan sonra {count} Mino Puan daha eklenecek.}}',
        notConfirmed:
            'Önceki siparişlerini eklemek için e-posta adresini onayla.',
        nothingLeft: 'Önceki siparişlerin zaten hesabında.',
        pending:
            '{count, plural, one {Siparişini aldıktan sonra {count} Mino Puan eklenecek.} other {Siparişini aldıktan sonra {count} Mino Puan eklenecek.}}',
        received:
            '{count, plural, one {{count} Mino Puan kazandın.} other {{count} Mino Puan kazandın.}}',
        sendLink: 'Bağlantıyı gönder',
    },
    details: {
        currentPassword: 'Mevcut şifre',
        currentPasswordHint: 'Yalnızca e-posta adresini değiştirirken gerekli.',
        defaultAddress: {
            text: 'Ödeme sırasında senin için doldurulur. Boş da bırakabilirsin.',
            title: 'Varsayılan adres',
        },
        google: {
            connect: 'Bağla',
            connected: 'Google hesabı bağlandı.',
            connectLabel: 'Google hesabını bağla',
            disconnect: 'Bağlantıyı kes',
            disconnected: 'Google hesabının bağlantısı kesildi.',
            disconnectLabel: 'Google hesabının bağlantısını kes',
            isConnected: 'Hesabına bağlı.',
            isNotConnected: 'Henüz hesabına bağlı değil.',
            title: 'Google ile giriş',
        },
        names: {
            displayName: 'Görünen ad',
            firstName: 'Ad',
            lastName: 'Soyad',
        },
        noConfirmation:
            'Onay e-postasını gönderemedik. E-posta adresin değişmedi. Daha sonra tekrar dene.',
        password: {
            change: 'Şifreyi değiştir',
            first: 'Şifre belirle',
            firstText:
                'Henüz kendi şifren yok. Şifreni belirlemek için bir bağlantı iste.',
            forgotten: 'Şifreni mi unuttun? E-postayla bağlantı gönder',
            linkSent:
                'Şifreni seçmek için e-postadaki bağlantıya tıkla. E-posta gelmedi mi? Spam klasörüne bak ya da bize ulaş.',
            linkSentBefore:
                'Az önce bir bağlantı istedin. Yenisini istemeden önce biraz bekle.',
            sendLink: 'Bağlantıyı gönder',
        },
        passwordForEmail:
            'E-posta adresini değiştirmek için mevcut şifreni gir.',
        save: 'Değişiklikleri kaydet',
        saved: 'Bilgilerin kaydedildi.',
        savedConfirmEmail:
            'Bilgilerin kaydedildi. Yeni adresini onaylamak için {email} adresine gelen e-postadaki bağlantıya tıkla. O zamana kadar eski adresin geçerli. E-posta gelmedi mi? Spam klasörüne bak ya da bize ulaş.',
        text: 'Adını ve e-posta adresini güncelle.',
        title: 'Hesap',
    },
    frame: {
        alreadySignedOut:
            'Burada zaten çıkış yapmıştın. Şu anda başka bir hesap açık.',
        everything: 'Tümü',
        kind: 'Tür',
        navigation: {
            details: 'Bilgiler',
            label: 'Hesap menüsü',
            orders: 'Siparişler',
            overview: 'Özet',
            points: 'Mino Puan',
            pointsShort: 'Puan',
            saved: 'Favoriler',
        },
        order: 'Yemek sipariş et',
        otherFilter: 'Başka bir filtre seç.',
        otherWord: 'Başka bir kelime dene.',
        otherWordOrFilter: 'Başka bir kelime dene ya da filtreleri temizle.',
        retry: 'Tekrar dene',
        signOut: 'Çıkış yap',
        tabs: {
            addresses: 'Adresler',
            details: 'Hesap bilgileri',
            label: 'Bilgilerim',
            preferences: 'Tercihler',
        },
        titles: {
            account: 'Hesabım',
            details: 'Bilgilerim',
            order: 'Sipariş bilgileri',
            orders: 'Siparişlerim',
            points: 'Mino Puan',
            saved: 'Favoriler',
        },
    },
    orderAgain: {
        text: 'Yemeklerini sepetine koyuyoruz.',
        title: 'Tekrar sipariş ver',
    },
    orders: {
        actions: {
            again: 'Tekrarla',
            follow: 'Siparişi takip et',
            followShort: 'Takip et',
            look: 'Siparişi gör',
            lookShort: 'Gör',
            pay: 'Şimdi öde',
        },
        all: 'Tüm siparişleri gör',
        count: '{count, plural, one {{count} sipariş} other {{count} sipariş}}',
        details: {
            collector: 'Teslim alacak kişi',
            lines: 'Sipariş',
            note: 'Notlar',
            phone: 'Telefon',
            pickup: 'Teslim alma bilgileri',
            receipts: 'Fişler',
        },
        empty: 'Henüz sipariş yok',
        kinds: {
            cancelled: 'İptal edildi',
            notPickedUp: 'Teslim alınmadı',
            open: 'Devam ediyor',
            pickedUp: 'Teslim alındı',
        },
        more: '{names} ve {count} ürün daha',
        noneFound: 'Sipariş bulunamadı',
        notFound: 'Sipariş bulunamadı',
        number: 'Sipariş {number}',
        pages: 'Sipariş sayfaları',
        pickupMoment: 'Teslim alma zamanı:',
        products: '{count, plural, one {{count} ürün} other {{count} ürün}}',
        review: {
            text: 'Yemeğin için bir yorum yaz.',
            title: 'Nasıldı?',
        },
        search: 'Yemek ya da numara ara',
        text: 'Siparişlerini gör ve durumlarını takip et.',
        today: 'Bugün',
    },
    overview: {
        again: 'Bunu tekrar sipariş et',
        greeting: 'Merhaba, {name}',
        greetingWaiting: 'Merhaba, <name></name>',
        missingPage: 'Böyle bir sayfa yok. İşte hesabının özeti.',
        ordered: 'Sipariş tarihi: {date}',
        pickup: 'Teslim alma: {day}',
        recent: 'Son siparişler',
        tiles: {
            addresses: '{count} kayıtlı',
            details: 'Ad, e-posta adresi ve şifre',
            points: '{count, plural, one {{count} Mino Puan} other {{count} Mino Puan}}',
            pointsToGo:
                '{count, plural, one {{reward} indirime {count} puan kaldı} other {{reward} indirime {count} puan kaldı}}',
            pointsWorth: 'Kullanabileceğin tutar: {worth}',
            preferences: 'Alerjiler ve teslim alma saati',
            saved: '{count, plural, one {{count} kayıtlı yemek} other {{count} kayıtlı yemek}}',
        },
        title: 'Hesap',
    },
    ownData: {
        cancel: 'Vazgeç',
        copy: 'Verilerinin bir kopyasını iste',
        copyAsked:
            'Kopyanı istemek için e-postadaki bağlantıya tıkla. E-posta gelmedi mi? Spam klasörüne bak ya da bize ulaş.',
        erase: 'Hesabı sil',
        eraseAsked:
            'Hesabını ancak e-postadaki bağlantıya tıklarsan sileriz. E-posta gelmedi mi? Spam klasörüne bak ya da bize ulaş.',
        erased: 'Adreslerin, favorilerin, alerjenlerin ve Mino Puanların silinir. Bu geri alınamaz.',
        eraseQuestion: 'Hesap silinsin mi?',
        kept: 'Vergi mevzuatı gereği sipariş tutarlarını ve sipariş ettiğin yemeklerin listesini adın ve iletişim bilgilerin olmadan 7 yıl saklarız.',
        text: 'Verilerinin bir kopyasını alabilir ya da hesabını sildirebilirsin. Bunu e-postana gelen bağlantıyla onaylarsın.',
        title: 'Verilerin',
        waitsForOrder:
            'Devam eden bir siparişin var. Tamamlanınca hesabını sileceğiz.',
    },
    points: {
        count: '{count, plural, one {{count} kayıt} other {{count} kayıt}}',
        earning:
            'Her {euro} için {rate} {count, plural, one {puan} other {puan}} kazanırsın.',
        enough: 'İndirim için yeterli puanın var. Ödeme sırasında kullan.',
        enoughFor: 'Ödeme sırasında {discount} indirim kullanabilirsin.',
        expiresNext:
            '{count, plural, one {{count} puanın süresi {date} tarihinde doluyor.} other {{count} puanın süresi {date} tarihinde doluyor.}}',
        expiry: {
            inactivity:
                '{count, plural, one {{count} gün boyunca puan kazanmaz ya da puanlarını indirim için kullanmazsan puanların silinir.} other {{count} gün boyunca puan kazanmaz ya da puanlarını indirim için kullanmazsan puanların silinir.}}',
            never: 'Puanlarının süresi dolmaz.',
            rolling:
                '{count, plural, one {Puanların, onları kazandıktan {count} gün sonra silinir.} other {Puanların, onları kazandıktan {count} gün sonra silinir.}}',
        },
        filters: {
            earned: 'Kazanılan',
            redeemed: 'Kullanılan',
        },
        history: 'Puan geçmişi',
        howItWorks: 'Puan nasıl kazanılır',
        kinds: {
            earned: 'Kazanıldı',
            expired: 'Süresi doldu',
            manual: 'Düzeltme',
            pending: 'Beklemede',
            redeemed: 'Kullanıldı',
            restored: 'İade edildi',
            reversed: 'Geri alındı',
        },
        negative: 'Bunu sonraki puanlarından düşeceğiz.',
        none: 'Henüz puan kazanmadın.',
        noneFound: 'Kayıt bulunamadı',
        off: 'Şu anda Mino Puan kazanılamıyor.',
        pages: 'Puan geçmişi sayfaları',
        progress: 'Mino Puan indirimine ne kadar kaldığı',
        progressValue: '{balance} / {target} puan',
        reversedWithOrder:
            'Bir sipariş iptal edilir ya da parası iade edilirse puanları da geri alırız.',
        steps: {
            collect: {
                text: 'Puanların, siparişini aldıktan sonra eklenir.',
                title: 'Siparişini teslim al',
            },
            earn: {
                deposit: 'Depozito sayılmaz.',
                title: 'Her siparişte kazan',
            },
            redeem: {
                minimum:
                    '{count, plural, one {{count} puandan itibaren indirim kazanırsın.} other {{count} puandan itibaren indirim kazanırsın.}}',
                minimumReward:
                    '{count, plural, one {{count} puandan itibaren {reward} indirim kazanırsın.} other {{count} puandan itibaren {reward} indirim kazanırsın.}}',
                text: 'Ödeme sırasında kullanırsın.',
                title: 'Puanlarını kullan',
                worth: 'Her puanın değeri {worth}.',
            },
        },
        table: {
            afterPickup: 'Teslim aldıktan sonra eklenir',
            balance: 'Bakiye',
            date: 'Tarih',
            order: 'Sipariş',
            points: 'Puan',
            value: 'Değer',
            what: 'Açıklama',
        },
        toGo: '{count, plural, one {İndirime {count} puan kaldı.} other {İndirime {count} puan kaldı.}}',
        toGoReward:
            '{count, plural, one {{reward} indirime {count} puan kaldı.} other {{reward} indirime {count} puan kaldı.}}',
        toGoWaiting: '<reward></reward> indirime <points></points> puan kaldı.',
        unit: '{count, plural, one {puan} other {puan}}',
        worth: 'Değeri {worth}',
    },
    preferences: {
        messages: {
            newsletter: {
                text: 'Fırsatlar, yeni yemekler ve mevsime özel kampanyalar.',
                title: 'Bülten',
            },
            reminder: {
                text: 'Siparişini alacağın gün kısa bir hatırlatma.',
                title: 'Teslim alma hatırlatması',
            },
            reviewRequest: {
                text: 'Siparişini aldıktan sonra nasıl bulduğunu sorarız.',
                title: 'Yorum isteği',
            },
            title: 'Mesajlar',
        },
        pickupTime: {
            none: 'Tercih yok',
            text: 'Uygunsa ödeme sırasında bu saati senin için seçeriz.',
            title: 'Tercih edilen teslim alma saati',
        },
        save: 'Tercihleri kaydet',
        saved: 'Tercihler kaydedildi.',
        savedNewsletterBusy:
            'Bülten dışında tercihlerin kaydedildi. Bugün artık onay e-postası gönderemiyoruz. Bülteni yarın tekrar aç.',
        savedNewsletterFailed:
            'Tercihlerin kaydedildi ama bültene kaydını tamamlayamadık. Daha sonra tekrar dene.',
        savedNewsletterInvited:
            'Tercihler kaydedildi. Bültene kaydolmak için sana gönderdiğimiz e-postadaki bağlantıya tıkla.',
    },
    saved: {
        empty: 'Favorilerin henüz boş.',
        noneFound: 'Yemek bulunamadı',
        pages: 'Favori sayfaları',
        search: 'Favorilerinde ara',
        text: 'En sevdiğin yemekleri kaydet, sonra hemen bulup sipariş et.',
    },
};
