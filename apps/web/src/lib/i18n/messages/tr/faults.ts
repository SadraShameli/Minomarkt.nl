import type { Translated } from '@minomarkt/shared/translated';

import type { faults as source } from '~/lib/i18n/messages/nl/faults';

export const faults: Translated<typeof source> = {
    call: 'Ara: {phone}',
    general: 'Bir şeyler ters gitti. Tekrar dene.',
    page: 'Bu sayfa açılamadı. Tekrar dene ya da bizi ara.',
    retry: 'Tekrar dene',
    title: 'Bir şeyler ters gitti',
};
