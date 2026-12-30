import type { Translated } from '@minomarkt/shared/translated';

import type { offers as source } from '~/lib/i18n/messages/nl/offers';

export const offers: Translated<typeof source> = {
    all: 'Tüm kampanyaları gör',
    badge: '{percent} indirim',
    bag: 'Çantanı güncel kampanyalarla doldur',
    coming: 'Sıradaki kuponlar',
    deal: 'fırsat',
    discount: 'indirim',
    from: 'Başlangıç: {date}',
    label: 'Kampanyalar',
    left: '{days, plural, =0 {Bugün son gün.} one {Son {days} gün.} other {Son {days} gün.}}',
    next: 'Sonraki kampanya',
    none: 'Şu anda kampanya yok. Yakında tekrar bak.',
    period: {
        day: 'Bugün',
        month: 'Bu ay',
        week: 'Bu hafta',
    },
    previous: 'Önceki kampanya',
    rail: '{count, plural, one {Bir kupon} =2 {İki kupon} =3 {Üç kupon} other {{count} kupon}} ve {amount} hoş geldin indirimi',
    range: '{day} – {to}',
    rangeOfMonths: '{from} – {to}',
    see: 'Yemeğe bak',
    today: 'Yalnızca bugün.',
    until: 'Son gün: {date}.',
    welcome: {
        applied: 'Sepetinde',
        code: 'Kodun',
        copied: 'Kopyalandı',
        copy: 'Kodu kopyala',
        first: 'İlk sipariş',
        selected: 'Seçildi',
        tab: 'Hoş geldin',
        table: 'İlk online siparişine {amount} indirim',
        tag: 'İlk çantan mı? {amount} indirim senin',
        tear: 'Kopar ve kopyala',
        ticket: 'Hoş geldin! İlk online siparişine indirim',
        used: 'Kullanıldı',
        usedTitle: 'Hoş geldin indirimini zaten kullandın',
    },
};
