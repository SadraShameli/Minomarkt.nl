import type { Translated } from '@minomarkt/shared/translated';

import type { pages as source } from '~/lib/i18n/messages/nl/pages';

export const pages: Translated<typeof source> = {
    alert: {
        code: {
            asking: {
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
        message: 'Bize yaz',
        route: 'Yol tarifi',
    },
    cookies: {
        head: {
            name: 'Ad',
            period: 'Süre',
            purpose: 'Amaç',
            sharing: 'Veri paylaşımı',
            title: 'Çerezler',
            use: 'Ne için',
        },
        nothingStored: 'Bu hizmet sitemize çerez yerleştirmez.',
        notShared: 'Bu veriler başkalarıyla paylaşılmaz.',
        periods: {
            browser: 'Tarayıcıyı kapatana kadar',
            cartOrTab: 'Yemekler sepetine girene ya da sekmeyi kapatana kadar',
            cleared: 'Silene kadar',
            customer:
                '“Oturum açık kalsın” ile 14 gün, yoksa tarayıcıyı kapatana kadar, en fazla 2 gün',
            day: '1 gün',
            days10: '10 gün',
            days14: '14 gün',
            hour: '1 saat',
            hourOrTab: '1 saat ya da sekmeyi kapatana kadar',
            hours10: '10 saat',
            link: 'Bağlantıyı kullanana kadar, en fazla 1 saat',
            minutes10: '10 dakika',
            minutes2: '2 dakika',
            minutes20: '20 dakika',
            minutes30: '30 dakika',
            months6: '6 ay',
            orderOrTab: 'Sipariş verene ya da sekmeyi kapatana kadar',
            refusal: 'İstatistikleri reddedene ya da kendin silene kadar',
            seen: 'Görene kadar, en fazla 10 dakika',
            signedIn: 'Girişin açık kaldığı sürece',
            tab: 'Sekmeyi kapatana kadar',
            testOrder: '60 dakika ya da sipariş gelene kadar',
            year: '1 yıl',
            years2: '2 yıl',
        },
        purposes: {
            accountLink:
                'Düğmeye tıklayana kadar e-postandaki bağlantıyı saklar',
            analyticsFlash:
                'Yeni sayfadan sonra girişi, yeni hesabı, değerlendirmeyi ya da tekrar siparişi sayar',
            cart: 'Sepetini saklar',
            cartCount: 'Sepetinde kaç ürün olduğunu gösterir',
            checkoutDraft: 'Ödeme sırasında yazdıklarını saklar',
            choice: 'Çerez tercihini hatırlar',
            customer: 'Girişini açık tutar',
            dishPreview: 'Bir yemeği yayına girmeden önce gösterir',
            formDraft: 'Hesabındaki bir forma yazdıklarını saklar',
            googleState: 'Google girişini yalnızca senin tamamlamanı sağlar',
            joinPages: 'Bir ziyaretin sayfalarını birleştirir',
            language: 'Seçtiğin dili hatırlar',
            map: 'Haritayı görmek istediğini hatırlar',
            menuBoard: 'Menu TV sayfasındaki seçimlerini hatırlar',
            messages:
                'Bir mesajı sonraki sayfaya taşır; örneğin giriş yaptıktan ya da tekrar sipariş verdikten sonra sepetinde ne değiştiğini',
            orderAgain:
                'Tekrar sipariş bağlantısının yalnızca bir kez çalışmasını sağlar',
            orderPass:
                'Sipariş kapalıyken işletme sahibinin bir deneme siparişi vermesini sağlar. Ziyaretçiler bu çerezi almaz',
            origin: 'Hangi siteden geldiğini hatırlar',
            pagePassword: 'Korumalı bir sayfanın şifresini girdiğini hatırlar',
            pagePreview: 'Bir sayfayı yayına girmeden önce gösterir',
            recording: 'Bir ziyaretin kaydını bir arada tutar',
            returning: 'Tekrar gelen ziyaretçiyi tanır',
            searchChoice: 'Hangi arama sonucunu seçtiğini hatırlar',
            searcher: 'Arama yapan ziyaretçiyi tanır',
            searchWord: 'Hangi kelimeyle bir sonuç seçtiğini hatırlar',
            signedIn: 'Hakkında bilgi tutmadan giriş yaptığını hatırlar',
            staff: 'Bir çalışanın girişini açık tutar',
            staffLanguage: 'Yönetim panelinin dilini hatırlar',
            staffLook: 'Yönetim panelinin dilini ve renklerini hatırlar',
            staffNotices:
                'Yönetim panelinde hangi bildirimlerin okunduğunu hatırlar',
            staffReload: 'Yönetim panelinin sürekli yeniden yüklenmesini önler',
            staffState: 'Girişi bu tarayıcıya bağlar',
            staffTheme: 'Yönetim panelinde açık ya da koyu görünümü hatırlar',
            toldCoupons:
                'Girişten sonra hangi süresi dolmuş indirim kodunu zaten okuduğunu hatırlar',
            welcome:
                'Hoş geldin indirimini alabilmen için hoş geldin sayfasına uğradığını hatırlar',
        },
        services: {
            ads: {
                name: 'Google reklamları',
                use: 'Google, ziyaretin ve siparişinle ilgili verileri profil oluşturmak, başka sitelerdeki reklamları sana göre ayarlamak ve işe yarayıp yaramadığını ölçmek için kullanabilir. Sitemizde reklam yok. Yalnızca iznin olursa başlar.',
            },
            algolia: {
                name: 'Algolia ile arama',
                use: 'Bir kelime yazdığında yemekleri ve sayfaları bulur. O zaman arama kelimelerin ve IP adresin Algolia’ya gider.',
            },
            algoliaMeasuring: {
                name: 'Algolia ölçümleri',
                use: 'Hangi arama sonuçlarının seçildiğini ve sonra hangi yemeklerin sipariş edildiğini ölçer. Yalnızca iznin olursa başlar.',
            },
            analytics: {
                name: 'Google Analytics',
                use: 'Ziyaretçileri ve siparişleri sayar. Reddedene kadar çalışır.',
            },
            clarity: {
                name: 'Clarity',
                use: 'Ziyaretçilerin bir sayfayı nasıl kullandığını gösterir. Yalnızca iznin olursa başlar.',
            },
            googleSignIn: {
                name: 'Google ile giriş',
                use: 'Hesap ve Ödeme sayfalarında Google hesabınla giriş yapma düğmesi.',
            },
            maps: {
                name: 'Google Maps',
                use: 'Mağazamızın olduğu haritayı gösterir. Yalnızca iznin olursa ya da Haritayı göster’e tıklarsan yüklenir. O zaman IP adresin Google’a gider.',
            },
            mollie: {
                name: 'Mollie',
                use: 'iDEAL veya kartla ödeme. Kart alanları Mollie’den gelir ve yalnızca kartı seçince yüklenir. O zaman IP adresin Mollie’ye gider.',
            },
            origin: {
                name: 'Siparişlerin kaynağı',
                use: 'Siparişle birlikte hangi siteden geldiğini saklar. Reddedene kadar çalışır.',
            },
            reviews: {
                name: 'Google müşteri yorumları',
                use: 'Siparişten sonra Google’ın sana değerlendirme için e-posta gönderip gönderemeyeceğini sorar. Yalnızca iznin olursa başlar.',
            },
            sentry: {
                name: 'Sentry kayıtları',
                use: 'Hataları bulabilmemiz için bazen bir sayfanın nasıl çalıştığını kaydeder. Tüm metinler ve yazdığın her şey gizlenir. Yalnızca iznin olursa başlar. Hata bildirimleri ve hız ölçümleri izin olmadan da Sentry’ye gidebilir. İçinde ne olduğunu gizlilik politikamızda okuyabilirsin.',
            },
            shop: {
                name: 'Mino Grill & Toast',
                use: 'Sepet, sipariş, hesabına giriş ve çerez tercihin.',
            },
            staff: {
                name: 'Yalnızca çalışanlar için',
                use: 'Yönetim paneline giriş ve çalışma. Ziyaretçiler bu çerezleri almaz.',
            },
            tagManager: {
                name: 'Google Tag Manager',
                use: 'Google Analytics ve Clarity’yi başlatır ve çerez tercihini Google’a iletir. İlk ziyaretinden itibaren, istatistik ve pazarlamayı reddedene kadar yüklenir. O zaman IP adresin ve tarayıcı bilgilerin Google’a gider.',
            },
        },
        sharedWith: 'Bu veriler şuraya gider: {company}.',
    },
    facts: {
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
        },
    },
    orderFood: 'Yemek siparişi',
    ourPackages: 'Paketlerimize göz at',
    ownData: {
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
    receipt: {
        notFound: 'Bu fişi bulamıyoruz.',
        notMade: 'Fiş şu an oluşturulamıyor. Birazdan tekrar dene.',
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
    titles: {
        order: 'Siparişin',
        payment: 'Ödemeyi tamamla',
    },
    usual: {
        allArticles: 'Tüm yazılar',
        articles: 'Yemek rehberimizden',
        cart: 'Sepet',
        checkout: 'Ödeme',
        facts: 'Pratik bilgiler',
        welcome: 'Mino’ya hoş geldin',
    },
};
