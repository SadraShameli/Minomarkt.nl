import type { Translated } from '@minomarkt/shared/translated';

import type { faults as source } from '~/lib/i18n/messages/nl/faults';

export const faults: Translated<typeof source> = {
    general: 'Bir şeyler ters gitti. Tekrar dene.',
    missingPart: 'Bu bölüm yüklenemedi.',
    outdated: 'Site az önce yenilendi. Sayfayı yenile ve tekrar dene.',
    reload: 'Sayfayı yenile',
    retry: 'Tekrar dene',
    title: 'Bir şeyler ters gitti',
    tooSlow: 'Bu çok uzun sürüyor. İnternetini kontrol et ve tekrar dene.',
    undo: 'Geri al',
};
