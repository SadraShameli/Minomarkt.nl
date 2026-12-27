import type { Translated } from '@minomarkt/shared/translated';

import type { pages as source } from '~/lib/i18n/messages/nl/pages';

export const pages: Translated<typeof source> = {
    alert: {
        confirm: {
            asking: {
                text: 'Bu yemek geri geldiğinde sana e-posta gönderelim mi?',
                title: 'Stok bildirimini onayla',
            },
            button: 'Onayla',
            done: {
                text: 'Bu yemek tekrar sipariş edilebilir olunca sana haber veririz.',
                title: 'Stok bildirimin açık',
            },
            failed: {
                text: 'Bu bağlantının süresi dolmuş ya da doğru değil. Bildirimi yemeğin sayfasından tekrar iste.',
                title: 'Onaylanamadı',
            },
        },
        page: 'Stok bildirimi',
        stop: {
            asking: {
                text: 'Bu yemek geri geldiğinde artık e-posta istemiyor musun?',
                title: 'Stok bildirimini kapatalım mı?',
            },
            button: 'Abonelikten çık',
            done: {
                text: 'Bu yemekle ilgili artık mesaj göndermeyeceğiz.',
                title: 'Aboneliğin iptal edildi',
            },
            failed: {
                text: 'Bu iptal bağlantısı çalışmıyor. Bize ulaş, senin için biz iptal edelim.',
                title: 'İptal edilemedi',
            },
        },
    },
    allPackages: 'Tüm paketleri gör',
    article: {
        cateringText:
            'Bize tarihi, kişi sayısını ve isteklerini söyle. Menü, fiyat ve teslim alma için sana dönüş yaparız.',
        cateringTitle: 'Kalabalık bir grup mu?',
        changed: 'Güncelleme: <date>{date}</date>',
        minutes: '{minutes} dk okuma',
        more: 'Yemek rehberimizden daha fazlası',
        orderAction: 'Online sipariş ver',
        orderText:
            '{shop} üzerinden online sipariş ver, yemeğini sıcak sıcak al: {place}.',
        orderTitle: 'Canın mı çekti?',
    },
    articles: {
        all: 'Tümü',
        clearFilters: 'Filtreleri temizle',
        clearWord: 'Aramayı temizle',
        count: '{count, plural, one {{count} yazı} other {{count} yazı}}',
        noAnswer: 'Arama şu an çalışmıyor. Birazdan tekrar dene.',
        none: 'Yazı bulunamadı',
        otherFilter: 'Başka bir filtre seç.',
        otherWord: 'Başka bir kelime dene.',
        otherWordOrFilter: 'Başka bir kelime dene ya da filtreleri temizle.',
        pager: 'Yazı sayfaları',
        search: 'Yazı ara',
        topic: 'Konu',
    },
    callUs: 'Bizi ara',
    catering: {
        action: 'Catering iste',
        pickup: 'Siparişini {shop} mağazasından alırsın: {street}, {city}.',
        steps: 'Nasıl işliyor?',
    },
    contact: {
        email: 'E-posta',
        message: 'Bize yaz',
        route: 'Yol tarifi',
    },
    facts: {
        address: 'Adres',
        daily: 'Her gün {opens}–{closes}',
        day: '{day} {opens}–{closes}',
        delivery: 'Eve teslimat',
        elsewhere:
            'Eve gelsin mi istiyorsun? Adresinin teslimat bölgesinde olup olmadığına {service} üzerinden bak.',
        order: 'Sipariş',
        ownPickup:
            '{shop} kendisi eve teslimat yapmıyor. Online sipariş verip yemeğini buradan alırsın: {place}.',
        parking: 'Otopark',
        parkingFree: 'Otopark ücretsiz: {place}.',
        pay: 'Ödeme',
        phone: 'Telefon',
        pickup: 'Yemek teslim alma',
        ways: {
            applepay: 'Apple Pay ile',
            bancontact: 'Bancontact ile',
            cash: 'teslim alırken nakit',
            creditcard: 'kartla',
            ideal: 'iDEAL veya Wero ile',
            paypal: 'PayPal ile',
        },
        waysToPay: '{ways} ya da {last}',
    },
    home: {
        address: 'Bizi burada bulursun: {street}, {city}.',
        addressInCentre: 'Bizi burada bulursun: {centre}, {street}, {city}.',
        favourites: 'Favoriler',
        pizzas: 'Pizzalar',
    },
    legal: {
        consent: 'İzinleri yönet',
        dutchCounts:
            'Bu çeviri sana yardımcı olmak içindir. Geçerli olan Hollandaca metindir.',
        dutchText: 'Hollandaca metni oku',
    },
    link: {
        contact: 'Bize ulaş',
        tooMany: 'Bunu çok fazla denedin. Biraz bekleyip tekrar dene.',
    },
    missing: {
        seeAll: 'Hepsini gör',
        text: 'Bu sayfa yok ya da taşındı. Bir yemek ara ya da bir kategori seç.',
        title: 'Bu sayfa bitti',
    },
    newsletter: {
        again: 'Tekrar kaydol',
        done: {
            text: 'Aramıza hoş geldin! Artık bültenimiz sana gelecek. İstediğin zaman her e-postanın altından çıkabilirsin.',
            title: 'Kaydoldun',
        },
        failed: {
            text: 'Bu bağlantının süresi dolmuş ya da daha önce kullanılmış. Bu sayfanın altından tekrar kaydol.',
            title: 'Kayıt olmadı',
        },
        trail: 'Bülten',
        waiting: {
            text: 'Kaydını şu an tamamlayamadık. Birkaç dakika sonra e-postadaki bağlantıya tekrar tıkla.',
            title: 'Biraz sabır',
        },
    },
    orderFood: 'Yemek siparişi',
    ourPackages: 'Paketlerimize göz at',
    ownData: {
        busy: 'Biraz sabır',
        deadLink:
            'Bu bağlantı artık çalışmıyor. Bilgilerini hesabından tekrar iste.',
        fileName: 'bilgilerim',
        machine: 'Veri dosyası olarak (JSON)',
        readable: 'Bilgilerimi indir',
        saved: 'Tamam. Dosya indirilenler klasöründe.',
        text: 'Bilgilerinin kopyasını buradan indirebilirsin. 7 gün boyunca istediğin kadar indirebilirsin. Dosyayı güvenli bir yerde sakla. Veri dosyasıyla başka bir program bilgilerini okuyabilir.',
        title: 'Bilgilerim',
        wrongLink:
            'Bu bağlantı doğru değil. Bilgilerini hesabından tekrar iste.',
    },
    packages: {
        googleText:
            '[winkel] menüleri ve paketleri: pizza, döner, kapsalon ve atıştırmalıkları birlikte uygun fiyata sipariş et, sıcak sıcak al: [plaats].',
        name: 'Paketler',
        question: 'Canın ne çekiyor?',
        text: 'Pizza, döner, kapsalon, atıştırmalıklar ve içecekler tek bir avantajlı siparişte: tek kişilik menüden tüm aileye yetecek pakete kadar. Paketini oluştur, sıcak sıcak gel al: [plaats].',
        title: 'Paketler ve menüler',
    },
    password: {
        field: 'Şifre',
        open: 'Sayfayı aç',
        text: 'Sayfayı açmak için şifreyi yaz.',
        title: 'Bu sayfa korumalı',
        trail: 'Korumalı sayfa',
        wait: 'Çok fazla denedin.\n{count, plural, one {{count} dakika} other {{count} dakika}} sonra tekrar dene.',
        wrong: 'Bu şifre doğru değil.\nTekrar dene.',
    },
    shop: 'Mağaza',
    stop: {
        button: 'Abonelikten çık',
        failed: {
            text: 'Bu iptal bağlantısı çalışmıyor. Bize ulaş, senin için biz iptal edelim.',
            title: 'İptal edilemedi',
        },
        page: 'Abonelikten çık',
        reminder: {
            asking: {
                text: 'Bizden teslim alma hatırlatması almak istemiyor musun? Siparişlerinle ilgili diğer mesajlar gelmeye devam eder.',
                title: 'Teslim alma hatırlatmaları gelmesin mi?',
            },
            done: {
                text: 'Sana teslim alma hatırlatması göndermeyeceğiz. Siparişlerinle ilgili diğer mesajlar gelmeye devam eder.',
                title: 'Aboneliğin iptal edildi',
            },
        },
        review: {
            asking: {
                text: 'Senden değerlendirme istememizi istemiyor musun? Siparişlerinle ilgili mesajlar gelmeye devam eder.',
                title: 'Değerlendirme istekleri gelmesin mi?',
            },
            done: {
                text: 'Sana değerlendirme isteği göndermeyeceğiz. Siparişlerinle ilgili mesajlar gelmeye devam eder.',
                title: 'Aboneliğin iptal edildi',
            },
        },
    },
    table: 'Tablo',
    tableOf: 'Tablo: {title}',
    usual: {
        allArticles: 'Tüm yazılar',
        articles: 'Yemek rehberimizden',
        cart: 'Sepet',
        checkout: 'Ödeme',
        facts: 'Pratik bilgiler',
        welcome: 'Mino’ya hoş geldin',
    },
};
