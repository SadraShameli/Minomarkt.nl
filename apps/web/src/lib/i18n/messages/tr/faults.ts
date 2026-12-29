import type { Translated } from '@minomarkt/shared/translated';

import type { faults as source } from '~/lib/i18n/messages/nl/faults';

export const faults: Translated<typeof source> = {
    call: 'Ara: {phone}',
    confirmHuman: 'Robot olmadığınızı onaylayın.',
    general: 'Bir şeyler ters gitti. Tekrar dene.',
    leaveAnyway: 'Yine de ayrıl',
    leaveTitle: 'Bu sayfadan ayrılmak istiyor musun?',
    missingPart: 'Bu bölüm yüklenemedi.',
    noInternet: 'İnternet bağlantın yok. Birazdan tekrar dene.',
    notVerified: 'Robot olmadığınızı doğrulayamadık. Lütfen tekrar deneyin.',
    number: 'Hata numarası:',
    outdated: 'Site az önce yenilendi. Sayfayı yenile ve tekrar dene.',
    page: 'Bu sayfa açılamadı. Tekrar dene ya da bizi ara.',
    reload: 'Sayfayı yenile',
    reloadAnyway: 'Yine de yenile',
    retry: 'Tekrar dene',
    stay: 'Kal',
    title: 'Bir şeyler ters gitti',
    tooSlow: 'Bu çok uzun sürüyor. İnternetini kontrol et ve tekrar dene.',
    typedIsLost: 'Yazdıkların silinecek.',
    undo: 'Geri al',
};
