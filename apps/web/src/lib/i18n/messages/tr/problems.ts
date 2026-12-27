import type { Translated } from '@minomarkt/shared/translated';

import type { problems as source } from '~/lib/i18n/messages/nl/problems';

export const problems: Translated<typeof source> = {
    shop: {
        allergens: '{item}, kaçınmak istediğin alerjenleri içeriyor: {names}.',
        alreadyOrdered: 'Bu siparişi zaten verdin.',
        busy: 'Şu an çok yoğunuz. Birkaç saniye sonra tekrar dene.',
        cartEmpty: 'Sepetin boş',
        checkDetails: 'Bilgilerini kontrol et ve tekrar dene.',
        choiceOff: '{group} için seçtiğin artık yok. Başka bir şey seç.',
        choiceRequired: '{group} için bir seçim yap.',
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
                '“{code}” indirim kodu en fazla {amount} tutarında geçerli.',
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
            'Online sipariş şu an kapalı. Tekrar sipariş verebileceğin zaman: {day}, {time}.',
        packageGone: 'Bu fırsat menüsü artık yok.',
        paymentFailed:
            'Ödeme başlatılamadı. Tekrar dene ya da başka bir ödeme yöntemi seç. Sorun sürerse bizimle iletişime geç.',
        paymentWaits: 'Ödemeni hazırlıyoruz. Birkaç saniye sürer.',
        points: 'Mino Puanların şu an kullanılamıyor.',
        pointsGone:
            'Mino Puan bakiyen az önce değişti ve bu indirim için yetmiyor. İndirimi kaldırdık; toplamı kontrol et ve siparişini tekrar ver.',
        preorderClosed: '{name} için ön sipariş kapandı.',
        preorderDays:
            'Sepetinde farklı günler için ön siparişler var. Her gün için ayrı sipariş ver.',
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
