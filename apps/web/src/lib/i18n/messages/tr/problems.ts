import type { Translated } from '@minomarkt/shared/translated';

import type { problems as source } from '~/lib/i18n/messages/nl/problems';

export const problems: Translated<typeof source> = {
    account: {
        addressInUse:
            'Bu e-posta adresi başka bir hesaba ait. E-posta adresin değişmedi.',
        addressInUseGoogle:
            'Bu e-posta adresiyle zaten bir hesap var. E-postayla gelen bağlantıyla giriş yap, ardından Bilgilerim bölümünden Google hesabını bağla.',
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
            'Google ile giriş yapılamadı. Tekrar dene ya da başka bir yol seç.',
        staffAddress: 'Çalışanlar için olan adresten giriş yap.',
        tooManySignIns:
            'Çok fazla giriş denemesi oldu. Birkaç dakika sonra tekrar dene.',
        wrongPassword: 'Bu şifre yanlış. Tekrar dene.',
    },
    shop: {
        allergens: '{item}, kaçınmak istediğin alerjenleri içeriyor: {names}.',
        alreadyOrdered: 'Bu siparişi zaten verdin.',
        busy: 'Şu an çok yoğunuz. Birkaç saniye sonra tekrar dene.',
        cartEmpty: 'Sepetin boş',
        checkDetails: 'Bilgilerini kontrol et ve tekrar dene.',
        choiceOff: '{group} için seçtiğin artık yok. Başka bir şey seç.',
        choiceRequired: '{group} için bir seçim daha yap.',
        choiceTooFew:
            '{group} için en az {minimum, plural, one {{minimum} seçim} other {{minimum} seçim}} yap.',
        choiceTooMany:
            '{group} için en fazla {maximum, plural, one {{maximum} seçim} other {{maximum} seçim}} yapabilirsin.',
        confirmPickup: 'Devam etmeden önce siparişi kendin alacağını onayla.',
        coupon: {
            alreadyAdded: '“{code}” indirim kodu zaten uygulandı.',
            email: '“{code}” indirim kodunu kullanmak için ödeme sırasında geçerli bir e-posta adresi gir.',
            expired: '“{code}” indirim kodu artık geçerli değil.',
            maximum:
                '“{code}” indirim kodu {amount} ve altındaki tutarlar için geçerli.',
            minimum: '“{code}” indirim kodu {amount} ve üzeri için geçerli.',
            notForAll:
                '“{code}” indirim kodu sepetindeki tüm ürünler için geçerli değil.',
            notForThese:
                '“{code}” indirim kodu sepetindeki ürünler için geçerli değil.',
            notOnOffer:
                '“{code}” indirim kodu indirimdeki ürünler için geçerli değil.',
            notYet: '“{code}” indirim kodu geçerli değil.',
            standsAlone:
                '“{code}” indirim kodu zaten uygulandı ve başka bir kodla birlikte kullanılamaz.',
            unknown: '“{code}” indirim kodu bulunamadı.',
            used: '“{code}” indirim kodu kullanım sınırına ulaştı.',
        },
        couponGone: {
            gone: '“{code}” indirim kodu sepetinden çıkarıldı.',
            minimum:
                '“{code}” indirim kodu {amount} ve üzeri için geçerli olduğundan siparişinden çıkarıldı.',
            otherCode:
                '“{code}” indirim kodu sepetinden çıkarıldı: “{other}” indirim kodu başka bir kodla birlikte kullanılamaz.',
            points: 'Mino Puan indirimin kaldırıldı: “{code}” indirim kodu Mino Puan ile birlikte kullanılamaz.',
            reason: '“{code}” indirim kodu sepetinden çıkarıldı: {reason}',
            sameCode:
                '“{code}” indirim kodu sepetinden çıkarıldı: bu kod başka bir kodla birlikte kullanılamaz.',
        },
        dishMaximum: 'Sipariş başına en fazla {maximum}× {name}.',
        gone: '{name} artık yok.',
        itemsMaximum:
            'Sipariş başına en fazla {maximum, plural, one {{maximum} ürün} other {{maximum} ürün}}. Fırsat menüsündeki her yemek de sayılır.',
        lineGone: 'Bu yemek artık sepetinde değil.',
        noTimes: 'Şu an teslim alma saati yok. Bizimle iletişime geç.',
        off: '{name} şu an yok.',
        orderingOff: 'Online sipariş şu an kapalı.',
        orderingOffUntil:
            'Online sipariş şu an kapalı. Tekrar sipariş verebileceğin zaman: {moment}.',
        packageGone: 'Bu fırsat menüsü artık yok.',
        paymentFailed:
            'Ödeme başlatılamadı. Tekrar dene ya da başka bir ödeme yöntemi seç. Sorun sürerse bizimle iletişime geç.',
        paymentWaits: 'Ödemeni hazırlıyoruz. Birkaç saniye sürer.',
        points: 'Mino Puanların şu an kullanılamıyor.',
        pointsGone:
            'Mino Puan bakiyen az önce değişti ve bu indirim için yetmiyor. İndirimi kaldırdık; toplamı kontrol et ve siparişini yeniden tamamla.',
        preorderClosed: '{name} için ön sipariş kapandı.',
        preorderDays:
            'Sepetinde farklı günlerde teslim alınacak ön siparişler var. Her teslim alma günü için ayrı sipariş ver.',
        required: {
            email: 'E-posta adresini gir.',
            firstName: 'Adını gir.',
            lastName: 'Soyadını gir.',
            note: 'Bir not yaz.',
            phone: 'Telefon numaranı gir.',
        },
        stockGone: '{name} stokta yok.',
        stockLow: 'Sadece {left}× {name} kaldı.',
        timeFull: 'Bu saat maalesef az önce doldu. Başka bir saat seç.',
        timeMissing: 'Tamamlamak için bir teslim alma saati seç.',
        timeOff: 'Bu saat uygun değil. Başka bir saat seç.',
        tooLong:
            'En fazla {maximum, plural, one {{maximum} karakter} other {{maximum} karakter}} kullan.',
        tooMany: 'Çok fazla istek. Daha sonra tekrar dene.',
        totalChanged: 'Siparişin değişti',
        validPhone: 'Geçerli bir telefon numarası gir.',
        weightMaximum: 'Sipariş başına en fazla {maximum} kg.',
        welcome: {
            firstOrder:
                'Hoş geldin indirimi sadece ilk online siparişin için geçerli. Kodu kaldırdık; yeni toplamı kontrol et ve tekrar sipariş ver.',
            minimum:
                'Hoş geldin indirimin {amount} ve üzeri için geçerli. Bu tutarı yeniden geçince indirim kendiliğinden geri gelir.',
            removed: 'Hoş geldin indirimin kaldırıldı.',
            standsAlone:
                'Hoş geldin indirimin kaldırıldı: “{code}” indirim kodu başka bir kodla birlikte kullanılamaz.',
        },
    },
};
