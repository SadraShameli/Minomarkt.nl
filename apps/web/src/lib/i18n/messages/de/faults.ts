import type { Translated } from '@minomarkt/shared/translated';

import type { faults as source } from '~/lib/i18n/messages/nl/faults';

export const faults: Translated<typeof source> = {
    call: 'Anrufen: {phone}',
    general: 'Etwas ist schiefgelaufen. Versuch es noch einmal.',
    page: 'Diese Seite konnte nicht geladen werden. Versuch es noch einmal oder ruf uns an.',
    retry: 'Noch einmal versuchen',
    title: 'Etwas ist schiefgelaufen',
};
