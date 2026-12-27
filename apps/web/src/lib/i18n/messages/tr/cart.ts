import type { Translated } from '@minomarkt/shared/translated';

import type { cart as source } from '~/lib/i18n/messages/nl/cart';

export const cart: Translated<typeof source> = {
    again: {
        added: '{count, plural, one {{count} ürün} other {{count} ürün}} yeniden eklendi.',
        apart: '{name} içindeki ürünler menü indirimi olmadan tek tek sepetinde.',
        notAdded: '{name} eklenmedi.',
        notAsPackage: '{name} fırsat menüsü olarak eklenemiyor.',
        nothing: 'Bu siparişteki ürünlerin hiçbiri yeniden eklenemedi.',
        notPossible: 'Bu sipariş tekrarlanamadı.',
        seeDish: '{name}: incele',
        seePackage: 'Menüye bak',
        skipped: 'Bazı ürünler şu an yok ve eklenmedi: {names}',
    },
    amounts: {
        coupon: 'İndirim kodu {code}',
        couponFor:
            'İndirim kodu {code} ({pieces, plural, one {{pieces} ürün} other {{pieces} ürün}})',
        deposit: 'Depozito',
        depositInside: 'depozito dahil',
        points: 'Mino Puan',
        subtotal: 'Ara toplam',
        total: 'Toplam',
    },
    count: '<number>{count}</number> {count, plural, one {ürün} other {ürün}}',
    coupon: {
        apply: 'Uygula',
        label: 'İndirim kodu',
        missing: 'Bir indirim kodu gir.',
    },
    dish: 'Yemek',
    empty: {
        button: 'Yemek sipariş et',
        text: 'Yemeklerimizden canının çektiğini seç.',
    },
    extras: 'Yanına iyi gider',
    favourites: 'Sevilenler',
    goOn: 'Alışverişe devam et',
    line: {
        amount: '{name} adedi',
        change: 'Değiştir',
        changeName: 'Değiştir: {name}',
        pickupOn: 'Teslim alma: {day}',
        pieces: 'Adet: {pieces}',
        remove: 'Çıkar: {name}',
        removePackage: 'Fırsat menüsünü çıkar: {name}',
        saving: '<amount>{amount}</amount> tasarruf',
    },
    notices: {
        points: 'Mino Puan bakiyen değişti. İndirimini kontrol et.',
        unpaid: 'Bu siparişi henüz ödemedin.',
    },
    overview: {
        checkOut: 'Ödemeye geç',
        firstPickup: 'En erken teslim alma: {day} · {time}',
        noServiceCosts: 'Gel al siparişte servis ücreti yok',
        noTimes: 'Uygun saat yok. <link>Bize ulaş.</link>',
        title: 'Özet',
    },
    packages: 'Fırsat menülerimize göz at',
    period: {
        both: '{days, plural, one {{days} gün} other {{days} gün}}, hesapla {accountDays, plural, one {{accountDays} gün} other {{accountDays} gün}}',
        same: '{days, plural, one {{days} gün} other {{days} gün}}',
    },
    placed: 'Siparişine bak',
    points: {
        guest: 'Hesabınla her siparişte Mino Puan kazanırsın.',
        guestEarns:
            'Hesabın olursa bu siparişle <points>{earned}</points> {earned, plural, one {Mino Puan} other {Mino Puan}} (<amount>{amount}</amount>) kazanırsın.',
        memberEarns:
            'Bu siparişle <points>{earned}</points> {earned, plural, one {Mino Puan} other {Mino Puan}} (<amount>{amount}</amount>) kazanıyorsun.',
        needed: '<amount>{amount}</amount> indirime <points>{needed}</points> {needed, plural, one {puan} other {puan}} kaldı',
        progress: 'Mino Puan indirimine ne kadar kaldığı',
        progressValue:
            '{goal} {goal, plural, one {puan} other {puan}} içinden {balance}',
        signIn: 'Giriş yap veya hesap aç',
        spend: 'Puanları kullan',
        spendable:
            '{balance} {balance, plural, one {Mino Puan} other {Mino Puan}} sahibisin. <amount>{amount}</amount> indirim için kullan.',
    },
    retry: 'Tekrar dene',
    updated:
        'Sepet güncellendi: {count, plural, one {{count} ürün} other {{count} ürün}}, toplam {total}',
    welcome: {
        applied: 'Hoş geldin indirimi zaten sepetinde.',
        available: 'Sepetinde otomatik olarak uygulanır.',
        conditions: {
            first: 'Mino’daki ilk online siparişin için geçerli.',
            last: 'Sadece online sipariş ve gel al için; başka indirim kodlarıyla birlikte kullanılamaz.',
            minimum: '{amount} ve üzeri siparişlerde.',
            until: 'Son gün: {date}.',
        },
        copied: 'Kopyalandı',
        copy: 'Kopyala',
        discount: 'indirim',
        label: '{amount} indirim',
        orCode: 'Ya da kodu kullan',
        order: 'Yemeklerini seç',
        selected: 'Seçildi',
        title: 'Mino’ya hoş geldin',
        toCart: 'Sepetine bak',
        used: 'Hoş geldin indirimi sadece ilk online siparişin için geçerli.',
    },
};
