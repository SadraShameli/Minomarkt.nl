import type { Translated } from '@minomarkt/shared/translated';

import type { faults as source } from '~/lib/i18n/messages/nl/faults';

export const faults: Translated<typeof source> = {
    general: 'Bir şeyler ters gitti. Tekrar dene.',
    retry: 'Tekrar dene',
    title: 'Bir şeyler ters gitti',
};
