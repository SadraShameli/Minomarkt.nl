import type { Translated } from '@minomarkt/shared/translated';

import type { consent as source } from '~/lib/i18n/messages/nl/consent';

export const consent: Translated<typeof source> = {
    accept: 'Kabul et',
    alwaysOn: 'Her zaman açık',
    choosePerKind: 'Türe göre seç',
    chosen: 'İstatistik {statistics, select, true {açık} other {kapalı}}, pazarlama {marketing, select, true {açık} other {kapalı}}. Buradan her zaman değiştirebilirsin.',
    chosenTitle: 'Seçimin',
    close: 'Kapat',
    explanation: {
        afterYes:
            'Diğer istatistikler ve pazarlama ancak onay verirsen başlar.',
        anyTime:
            'Cloudflare hemen ölçer, ama çerezsiz. Her zaman değiştirebilirsin.',
        untilRefused:
            'Sen reddedene kadar Google Analytics çalışır ve siparişlerin hangi siteden geldiğini kaydederiz.',
    },
    kinds: {
        functional: {
            text: 'Sitenin çalışması için gerekli, örneğin sepetin.',
            title: 'Gerekli',
        },
        marketing: {
            text: 'Başka sitelerdekiler de dahil olmak üzere reklamlar için profil oluşturur, Google Haritalar’ı gösterir ve siparişinden sonra Google’ın senden değerlendirme istemesine izin verir. Bunlar ancak onay verirsen başlar.',
            title: 'Pazarlama',
        },
        statistics: {
            text: 'Sen reddedene kadar Google Analytics çalışır ve siparişlerin hangi siteden geldiğini kaydederiz. Clarity, Algolia ölçümleri ve Sentry kayıtları ancak onay verirsen başlar.',
            title: 'İstatistik',
        },
    },
    next: 'İleri',
    off: 'Kapalı',
    on: 'Açık',
    open: 'İzinleri yönet',
    policy: 'Çerez politikası',
    previous: 'Geri',
    progress: '{card}/{cards}',
    refuse: 'Reddet',
    save: 'Seçimi kaydet',
    saved: 'Seçimin kaydedildi. İstatistik {statistics, select, true {açık} other {kapalı}}, pazarlama {marketing, select, true {açık} other {kapalı}}. Çerez politikası sayfasından her zaman değiştirebilirsin.',
    switchSaved: 'Kaydedildi',
    title: 'Çerez kullanıyoruz',
    withoutScripts: 'JavaScript olmadan burada seçim yapamazsın.',
};
