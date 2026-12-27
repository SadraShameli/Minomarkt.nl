import type { Translated } from '@minomarkt/shared/translated';

import type { checkout as source } from '~/lib/i18n/messages/nl/checkout';

export const checkout: Translated<typeof source> = {
    changes: {
        description: 'Henüz hiçbir şey sipariş edilmedi. Böyle uygun mu?',
        gone: 'Kaldırıldı',
        leave: 'Siparişine dön',
        now: 'Şimdi:',
        was: 'Önce:',
    },
    collect:
        'Siparişimi kendim almam gerektiğini biliyorum. Biz teslimat yapmıyoruz. Sipariş vererek <link>gizlilik politikamızı</link> kabul edersin.',
    details: {
        addresses: 'Kayıtlı bir adres seç',
        confirmation: 'Onayın şu adrese gidiyor: <email>{email}</email>.',
        firstName: 'Ad',
        lastName: 'Soyad',
        news: 'Siparişinle ilgili mesajlar şu adrese gidiyor: <email>{email}</email>.',
        otherAddress: 'Başka adres',
        title: 'Bilgilerin',
    },
    empty: 'Ödemeye geçmek için önce sepetine bir şey ekle.',
    noAnswer: {
        cash: 'Bir şeyler ters gitti. Tekrar dene. Siparişinin bize ulaştığından emin değil misin? Bizi ara.',
        online: 'Bir şeyler ters gitti. Tekrar sipariş vermeden önce hesabından para çekilip çekilmediğine bak.',
    },
    orders: 'Siparişlerine git',
    payment: 'Ödeme',
    pickup: {
        day: 'Tarih',
        full: '{time} (dolu)',
        gone: 'Seçtiğin {time} saati artık uygun değil. Başka bir saat seç.',
        note: 'Notlar',
        noteExample: 'Örn. yağsız olsun, kalın kıyma vb.',
        noTimes:
            'Şu an teslim alma saati yok. <link>Bizimle iletişime geç.</link>',
        preorder:
            'Siparişinde bir ön sipariş var. Sadece şu gün alabilirsin: {day}.',
        time: 'Saat',
        timeChoice: 'Bir saat seç',
        title: 'Gel al',
    },
    pickupWindow:
        'Ödeme sırasında bir teslim alma saati seçersin: {slot, plural, one {{slot} dakika} other {{slot} dakika}} aralıklarla, siparişinden en erken {lead, plural, one {{lead} dakika} other {{lead} dakika}} sonra, en fazla {days, plural, one {{days} gün} other {{days} gün}} öncesinden.',
    pointsGone:
        'Mino Puan bakiyen az önce değişti ve bu indirim için yetmiyor. İndirimi kaldırdık; toplamı kontrol et ve siparişini tekrar ver.',
    steps: {
        details: 'Bilgiler',
        filled: 'dolduruldu',
        label: 'Adımlar',
        pickup: 'Gel al',
    },
    summary: {
        change: 'Sepetini düzenle',
        hide: 'Ürünleri gizle',
        show: 'Ürünleri göster',
        title: 'Siparişin',
    },
    testOrder: {
        button: 'Yemeklere git',
        text: 'Şimdi bir deneme siparişi verebilirsin.',
        title: 'Deneme siparişi',
    },
    title: 'Ödeme',
};
