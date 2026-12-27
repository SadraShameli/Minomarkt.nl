import type { Translated } from '@minomarkt/shared/translated';

import type { faults as source } from '~/lib/i18n/messages/nl/faults';

export const faults: Translated<typeof source> = {
    general: 'Etwas ist schiefgelaufen. Versuch es noch einmal.',
    retry: 'Noch einmal versuchen',
    title: 'Etwas ist schiefgelaufen',
};
