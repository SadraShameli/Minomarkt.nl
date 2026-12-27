import type { Translated } from '@minomarkt/shared/translated';

import type { menuBoard as source } from '~/lib/i18n/messages/nl/menu-board';

export const menuBoard: Translated<typeof source> = {
    add: {
        all:
            '{count, plural, =2 {İkisini de fişe ekle} one {Fişe ekle} other {{count} tanesini de fişe ekle}}',
        page: 'Yalnızca bu sayfa',
        screen: 'Yalnızca bu ekran',
    },
    contents: {
        only: 'Yalnızca {names}.',
        whole: 'Menünün tamamı burada.',
    },
    count: {
        both: '{screens} ve {pages}',
        pages: '{count, plural, one {{count} sayfa} other {{count} sayfa}}',
        screens: '{count, plural, one {{count} ekran} other {{count} ekran}}',
    },
    download: {
        all: 'Hepsini indir ({count})',
        allShort: 'Hepsi ({count})',
        busy: 'Lütfen bekle, {done}/{count} hazır',
        close: 'Kapat',
        done: '{name} indirildi.',
        doneMany:
            '{count, plural, one {{count} dosya} other {{count} dosya}} indirildi, hepsi {name} içinde.',
        failed: 'Bazı dosyalar indirilemedi',
        notMade: 'Ekran dosyaya dönüştürülemedi.',
        pages:
            '{count, plural, one {{count} sayfa} other {{count} sayfa}} indir',
        retry: 'Tekrar dene',
        screens:
            '{count, plural, one {{count} ekran} other {{count} ekran}} indir',
        signIn: 'İndirmek için giriş yap',
        signInShort: 'Giriş yap',
        some: 'İndir ({count})',
        stop: 'Durdur',
        stopped: 'Durduruldu, hiçbir şey indirilmedi.',
    },
    empty: 'Şu an hazır tasarım yok.',
    failed: 'Menü yüklenemedi.',
    faults: {
        line: '{screens}: {reason}',
        offline: 'internet yok.',
        other: 'dosya oluşturulamadı.',
        photo: 'bir fotoğraf yüklenmiyor.',
        photoOf: 'şu fotoğraf yüklenmiyor: {photo}.',
        signedOut: 'oturumun kapandı. Sayfayı yenile.',
    },
    files: {
        both: '{first} ve {last}',
        ofKind: '{count} {kind}',
    },
    groups: {
        fold: 'Katlamak için',
        print: 'Yazdırmak için',
        tv: 'TV için',
    },
    introduction:
        'Bir tasarım seç, TV ya da yazıcı için indir. Her zaman güncel fiyatlarla.',
    jump: 'Git:',
    next: 'Sonraki: {design}',
    onReceipt: 'Fişte',
    position: '{place}/{count}',
    previous: 'Önceki: {design}',
    receipt: {
        again: 'Geçen seferkiyle aynı',
        clear: 'Fişi boşalt',
        cleared: 'Fiş boşaltıldı',
        count: '{count} seçildi',
        empty: 'boş',
        formats: 'Yazdırma biçimi',
        hint:
            'Henüz boş. Bir tasarımda "{button}" düğmesini seç ya da hepsini tek seferde indir.',
        remove: 'Fişten çıkar: {name}',
        removed: 'Fişten çıkarıldı: {name}',
        title: 'Fişin',
    },
    remove: {
        all: 'Fişten çıkar',
        page: 'Bu sayfayı çıkar',
        screen: 'Bu ekranı çıkar',
    },
    share: {
        pages:
            '{chosen} / {count, plural, one {{count} sayfa} other {{count} sayfa}}',
        screens:
            '{chosen} / {count, plural, one {{count} ekran} other {{count} ekran}}',
        wholePages:
            '{count, plural, one {{count} sayfa} other {{count} sayfanın tümü}}',
        wholeScreens:
            '{count, plural, one {{count} ekran} other {{count} ekranın tümü}}',
    },
    size: '<part>{count},</part> <part>{size}</part>',
    sizes: {
        a4Folded: 'A4 katlanmış',
        a4Portrait: 'A4 dikey',
        a5Portrait: 'A5 dikey',
        tv: '1920 × 1080',
    },
    theme: {
        dark: 'Koyu',
        light: 'Açık',
        title: 'Arka plan',
    },
    title: 'TV ve baskı menüsü',
    view: 'Gör: {screen}',
    withoutScripts:
        'Bu sayfanın menüler için JavaScript’e ihtiyacı var. JavaScript’i aç ve tekrar dene.',
};
