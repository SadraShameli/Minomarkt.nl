import type { Translated } from '@minomarkt/shared/translated';

import type { dish as source } from '~/lib/i18n/messages/nl/dish';

export const dish: Translated<typeof source> = {
    inPackages: {
        one: 'Bu menünün içinde',
        several: 'Bu menülerin içinde',
    },
    kinds: {
        ayran: '{count, plural, one {{count} ayran} other {{count} ayran}}',
        baklava:
            '{count, plural, one {{count} porsiyon baklava} other {{count} porsiyon baklava}}',
        burger: '{count, plural, one {{count} burger} other {{count} burger}}',
        cola: '{count, plural, one {{count} kola} other {{count} kola}}',
        dish: '{count, plural, one {{count} yemek} other {{count} yemek}}',
        drink: '{count, plural, one {{count} içecek} other {{count} içecek}}',
        fries:
            '{count, plural, one {{count} patates kızartması} other {{count} patates kızartması}}',
        friesOorlog:
            '{count, plural, one {{count} patat oorlog} other {{count} patat oorlog}}',
        kapsalon:
            '{count, plural, one {{count} kapsalon} other {{count} kapsalon}}',
        nuggets:
            '{count, plural, =1 {tavuk nugget} one {{count} tavuk nugget} other {{count} tavuk nugget}}',
        pizza: '{count, plural, one {{count} pizza} other {{count} pizza}}',
        platter: '{count, plural, one {{count} tabak} other {{count} tabak}}',
        salad: '{count, plural, one {{count} salata} other {{count} salata}}',
        turkishPizza:
            '{count, plural, one {{count} lahmacun} other {{count} lahmacun}}',
        wings:
            '{count, plural, one {{count} tavuk kanadı} other {{count} tavuk kanadı}}',
        wrap: '{count, plural, one {{count} dürüm} other {{count} dürüm}}',
        wrapOrBun:
            '{count, plural, one {{count} dürüm veya sandviç} other {{count} dürüm veya sandviç}}',
    },
    morePackages: 'Diğer fırsat menüleri',
    photo: 'Fotoğraf {number}',
    photos: 'Fotoğraflar',
    pickup: {
        collect: {
            text:
                'Yemeğin sıcak sıcak seni bekliyor: {place}. Otopark ücretsiz.',
            title: 'Yemeğini al',
        },
        compose:
            'Her yemek için seçimini yap. Sonra menünün tamamı sepetine eklenir.',
        composeTitle: 'Bu menüyü oluştur',
        halal: {
            text: 'Tüm etlerimiz helaldir ve her gün taze hazırlanır.',
            title: '%100 helal',
        },
        moment: 'Teslim alma saatini seç',
        order: {
            text: 'Menünün tamamını tek seferde sepetine eklersin.',
            title: 'Bu menüyü sipariş et',
        },
        title: 'Gel al nasıl işler',
    },
    productNumber: 'Ürün numarası: {number}',
    receipt: {
        apart: 'Ayrı ayrı alınca',
        price: 'Menü fiyatı',
        saving: 'Menü indirimi',
        title: 'Fiyat özeti',
    },
    related: 'Bunlar da hoşuna gidebilir',
    reviews: {
        about:
            'Herkes değerlendirme yazabilir. Her değerlendirmeyi yayımlamadan önce okuruz. Yanında ‘Doğrulanmış alıcı’ yazıyorsa, yazanın bu yemeği satın aldığını siparişten gördük. Diğer değerlendirmelerde bunu kontrol etmedik. Puan, onaylanan tüm yıldızlı değerlendirmelerin ortalamasıdır.',
        account: 'Değerlendirmende hesabındaki ad görünür.',
        agree:
            'Değerlendirme göndererek <link>gizlilik politikamızı</link> kabul edersin.',
        answer: 'Yanıtımız',
        average: 'Ortalama 5 üzerinden {score} yıldız',
        buyer: 'Doğrulanmış alıcı',
        count:
            '{count, plural, one {{count} değerlendirme} other {{count} değerlendirme}}',
        fields: {
            email: 'E-posta adresini gir.',
            name: 'Adını gir.',
            stars: 'Kaç yıldız verdiğini seç.',
            text: 'Değerlendirmeni yaz.',
        },
        google: 'Bizi Google’da değerlendir',
        none: 'Henüz değerlendirme yok. İlkini sen yaz.',
        send: 'Değerlendirmeyi gönder',
        stars: '{count, plural, one {{count} yıldız} other {{count} yıldız}}',
        starsOf: '5 üzerinden {stars} yıldız',
        thanks:
            'Değerlendirmen için teşekkürler! Yayımlamadan önce her değerlendirmeyi kontrol ederiz.',
        title: 'Değerlendirmeler',
        tooLong: 'En fazla {maximum} karakter kullan.',
        tooMany:
            'Son bir saatte birkaç değerlendirme gönderdin. Daha sonra tekrar dene.',
        unknownName: 'Müşteri',
        what: 'Nasıl buldun?',
        write: 'Değerlendirme yaz',
        yours: 'Puanın',
    },
    usage: 'Hazırlama önerisi',
};
