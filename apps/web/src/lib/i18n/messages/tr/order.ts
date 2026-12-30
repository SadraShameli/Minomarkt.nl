import type { Translated } from '@minomarkt/shared/translated';

import type { order as source } from '~/lib/i18n/messages/nl/order';

export const order: Translated<typeof source> = {
    actions: {
        again: 'Tekrar sipariş ver',
        cancel: 'Siparişi iptal et',
        cashOrOther: 'Nakit veya başka yöntemle öde',
        change: 'Siparişi değiştir',
        contact: 'İletişim',
        continuePaying: 'Ödemeye devam et',
        keepShopping: 'Menüye dön',
        myOrders: 'Siparişlerimi gör',
        otherWay: 'Başka ödeme yöntemi',
        payAgain: 'Tekrar öde',
        payDifference: 'Şimdi öde',
        payOnline: 'Şimdi online öde',
        refresh: 'Sayfayı yenile',
        review: 'Bizi Google’da değerlendir',
        signIn: 'Giriş yap veya hesap oluştur',
        tryAgain: 'Tekrar dene',
    },
    cards: {
        collector: 'Kim teslim alacak?',
        keepLink: 'Bağlantını sakla',
        note: 'Notlar',
        onward: 'Başka bir lezzet?',
        onwardText: 'Siparişlerine bak ya da başka neler yaptığımızı gör.',
        onwardTextGuest: 'Senin için başka neler yaptığımızı gör.',
        order: 'Siparişin',
        parking: '{place} yakınında ücretsiz park edebilirsin.',
    },
    extras: {
        chargeback: 'Bankan ödemeni geri aldı. Bizi ara: {phone}.',
        difference: '{difference}. Bunu teslim alırken de ödeyebilirsin.',
        differenceAmount: 'Ödemen gereken tutar: {amount}',
        onlineFailed:
            'Online ödeme tamamlanamadı. {amount} tutarını teslim alırken ödeyebilir veya tekrar deneyebilirsin.',
        onlineOpen:
            'Online ödemen devam ediyor. Olmazsa teslim alırken ödersin.',
        paidTwice: '{amount} fazla ödedin. Bu tutarı geri gönderdik.',
        paidTwiceStillOwed:
            '{amount} fazla ödedin. Bu tutarı sana geri göndereceğiz.',
        pointsEarned:
            'Bu siparişle {count, plural, one {{count} Mino Puan} other {{count} Mino Puan}} kazandın.',
        pointsExpected:
            'Bu sipariş teslim alınınca {count, plural, one {{count} Mino Puan} other {{count} Mino Puan}} kazanacaksın.',
        pointsGivenBack:
            '{count, plural, one {Kullandığın {count} Mino Puan geri yüklendi.} other {Kullandığın {count} Mino Puan geri yüklendi.}}',
        pointsInvitation: 'Hesabın olursa her siparişte Mino Puan kazanırsın.',
        pointsTakenOff:
            '{count, plural, one {Bu siparişten kazandığın {count} Mino Puan geri alındı.} other {Bu siparişten kazandığın {count} Mino Puan geri alındı.}}',
        timeChanged: 'Teslim alma saatin değişti.',
    },
    facts: {
        chosenMoment: 'Seçtiğin teslim alma saati',
        moment: 'Teslim alma saati',
        number: 'Sipariş',
        placedAt: 'Sipariş tarihi',
    },
    hidden: {
        noAccess:
            'Siparişinin onay mesajındaki bağlantıyı kullan. Bulamıyor musun? Sipariş numaranı hazırla ve bize ulaş.',
        outOfReach:
            'Siparişini şu anda gösteremiyoruz. Birkaç dakika sonra tekrar dene. Siparişin olduğu gibi duruyor.',
        title: 'Sipariş görüntülenemiyor',
    },
    keep: {
        copied: 'Kopyalandı',
        copy: 'Bağlantıyı kopyala',
        selected: 'Seçildi',
        text: 'Sana onay mesajı göndermeyeceğiz. Bu bağlantıyla siparişinin durumunu her zaman görebilirsin. Bağlantıyı iyi sakla ve kimseyle paylaşma. Bu bağlantıya sahip herkes senin siparişini görebilir. Bir değişiklik olursa sana haber veririz.',
    },
    pay: {
        button: {
            cash: 'Sipariş ver, teslim alırken öde',
            confirm: 'Siparişi onayla',
            free: 'Siparişi ver',
            now: 'Şimdi öde',
            online: 'Sipariş ver ve öde',
        },
        card: {
            check: 'Kart bilgilerini kontrol et ve tekrar dene.',
            checkField: 'Bu alanı kontrol et.',
            code: 'CVC/CVV',
            expiry: 'Son kullanma tarihi (AA / YY)',
            holder: 'Kart üzerindeki isim',
            notPossible:
                'Kartla ödeme şu anda çalışmıyor. Başka bir yöntem seç.',
            number: 'Kart numarası',
            safe: 'Mollie ile güvenli ödeme',
        },
        choice: 'Ödeme yöntemi',
        needsScripts:
            'Ödeme için bu sayfada JavaScript gerekiyor. Aç veya bizi ara: {phone}.',
        none: 'Şu anda kullanılabilir ödeme yöntemi yok. Bize ulaş veya daha sonra tekrar dene.',
        privacy:
            'Devam ederek <link>gizlilik politikamızı</link> kabul edersin.',
        recovery: 'Ödeme sayfası açılmıyor mu? Siparişini görüntüle',
        sentence: {
            applepay: 'Apple Pay ile',
            bancontact: 'Bancontact ile',
            cash: 'teslim alırken nakit',
            creditcard: 'kartla',
            googlepay: 'Google Pay ile',
            ideal: 'iDEAL veya Wero ile',
            paypal: 'PayPal ile',
        },
        title: 'Ödemeyi tamamla',
        total: 'KDV dahil toplam',
        unsure: 'Bir şeyler ters gitti. Tekrar ödemeden önce hesabından para çekilip çekilmediğine bak.',
        ways: {
            card: 'Kart',
            cash: 'Teslim alırken nakit',
        },
    },
    press: {
        bankChecks:
            'Ödemen hâlâ kontrol ediliyor. Biraz bekle veya önce iptal et.',
        changed:
            'Önceki siparişin iptal edildi. Sipariş vermek için ödeme adımını yeniden tamamla.',
    },
    questions: {
        cancel: {
            text: 'Siparişini hazırlamayız ve teslim alma saatin boşa çıkar.',
            title: 'Sipariş iptal edilsin mi?',
            yes: 'Siparişi iptal et',
        },
    },
    receipts: {
        invoice: 'Faturayı gör',
        newTab: '(PDF, yeni sekmede açılır)',
        receipt: 'Fişi gör',
        refund: 'İade fişini gör',
    },
    refunds: {
        difference: 'Değişiklikten sonra iade edilen fark',
        differenceOnItsWay: 'Sipariş değişikliği sonrası fark iadesi yolda',
        done: 'İade edildi',
        left: 'İade sonrası toplam',
        onItsWay: 'İade yolda',
        owed: 'Sana iade edeceğimiz tutar',
        removed: '{name} (siparişten çıkarıldı)',
    },
    steps: {
        done: 'Tamam',
        label: 'Siparişinin durumu',
        pickedUp: 'Teslim alındı',
        preparing: 'Hazırlanıyor',
        ready: 'Teslime hazır',
        received: 'Alındı',
    },
    texts: {
        bankChecks:
            'Teslim alma saatin geçti ve ödemen onaylanmadı. Hesabından para çekildi mi? Bizi ara: {phone}. Çekilmediyse tekrar sipariş ver.',
        beingMade: 'Ödemeni hazırlıyoruz. Birkaç saniye sürer.',
        cancelled:
            'Bu sipariş hazırlanmayacak. Aynı siparişi tek tıkla tekrar verebilirsin.',
        cancelRequested:
            'Bu sipariş hazırlanmayacak. Para iaden için işlem yapıyoruz. Soruların varsa bizi ara: {phone}.',
        confirmedByMail: 'Onayı e-postayla göndereceğiz.',
        confirmedBySms: 'Bu sayfanın bağlantısını SMS ile göndereceğiz.',
        failed: 'Siparişin henüz ödenmedi, bu yüzden hazırlanmıyor.',
        goneCoupon:
            'Ödeme yapılamıyor: indirim kodun artık geçerli değil. Tekrar sipariş ver.',
        goneDish:
            'Ödeme yapılamıyor: yemeklerden biri artık yok. Tekrar sipariş ver.',
        gonePoints:
            'Ödeme yapılamıyor: puanların artık kullanılamıyor. Tekrar sipariş ver.',
        held: 'Teslim alma saatini şu saate kadar tutuyoruz: {time}.',
        justPaid: 'Az önce mi ödedin? Biraz bekle.',
        moneyBack: 'Bu siparişin tutarı iade edildi.',
        moneyOnItsWay:
            'Bu sipariş hazırlanmayacak. {amount} iade alacaksın. Para genelde birkaç iş günü içinde hesabında olur.',
        notConfirmed:
            'Onay mesajı gelmeyecek. Bu sayfa kanıtın, o yüzden bağlantıyı sakla.',
        notPickedUp:
            'Bu siparişi teslim almadın. Soruların varsa bizi ara: {phone}.',
        notStarted:
            'Ödeme başlatılamadı. Tekrar dene veya başka bir ödeme yöntemi seç. Yine olmazsa bize ulaş.',
        open: 'Ödemen gelir gelmez siparişini bu sayfada onaylarız.',
        openByMail:
            'Ödemen gelir gelmez sana e-postayla onay göndeririz. Genelde bir dakikadan kısa sürer.',
        paidAfterTime:
            'Ödemen geldi ama teslim alma saatin geçmişti. Bizi ara, yeni bir saat belirleyelim: {phone}.',
        paidWhenFull:
            'Ödemen geldi ama teslim alma saatin bu arada doldu. Başka bir saat için seni arayacağız. Paranı geri mi istersin? Bizi ara: {phone}.',
        payAtPickup: 'Siparişini teslim alırken {amount} ödersin.',
        payCash: 'Teslim alırken nakit ödeyebilirsin.',
        payOn: 'Ödemeye şimdi devam edebilirsin.',
        payOnOrCash: 'Ödemeye devam et veya teslim alırken nakit ödemeyi seç.',
        pickedUp: 'Afiyet olsun!',
        preparing: 'Siparişini hazırlıyoruz.',
        ready: 'Güzel haber: siparişin hazır, gelip alabilirsin. Seni bekliyoruz!',
        received: 'Siparişini aldık, hazırlamaya başlıyoruz.',
        refundFailed:
            'Para iaden henüz yapılamadı. İlgileniyoruz. Soruların mı var? Bizi ara: {phone}.',
        stillFree: 'Teslim alma saatin artık ayrılmış değil ama hâlâ boş.',
        timeGone:
            'Ödeme yapılamıyor: teslim alma saatin uygun değil. Yeni bir saat seçmek için tekrar sipariş ver. Ödedin mi? Önce bizi ara: {phone}.',
        timeOver:
            'Ödeme yapılamıyor: teslim alma saatin geçti. Yeni bir saat seçmek için tekrar sipariş ver. Ödedin mi? Önce bizi ara: {phone}.',
    },
    titles: {
        cancelled: 'Sipariş iptal edildi',
        cancelling: 'Siparişini iptal ediyoruz',
        failed: 'Ödeme tamamlanamadı',
        moneyBack: 'Sipariş tutarı iade edildi',
        notConfirmed: 'Ödeme onaylanmadı',
        notPaid: 'Ödenmedi',
        notPickedUp: 'Teslim alınmadı',
        open: 'Ödeme henüz ulaşmadı',
        paymentReceived: 'Ödeme alındı',
        pickedUp: 'Teslim alındı',
        placed: 'Siparişin alındı!',
        ready: 'Teslime hazır',
        waiting: 'Ödemeni bekliyoruz',
    },
};
