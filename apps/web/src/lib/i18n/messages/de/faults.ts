import type { Translated } from '@minomarkt/shared/translated';

import type { faults as source } from '~/lib/i18n/messages/nl/faults';

export const faults: Translated<typeof source> = {
    general: 'Etwas ist schiefgelaufen. Versuch es noch einmal.',
    missingPart: 'Dieser Teil konnte nicht geladen werden.',
    outdated:
        'Der Shop wurde gerade aktualisiert. Lade die Seite neu und versuch es noch einmal.',
    reload: 'Seite neu laden',
    retry: 'Noch einmal versuchen',
    title: 'Etwas ist schiefgelaufen',
    tooSlow:
        'Das dauert zu lange. Prüf dein Internet und versuch es noch einmal.',
    undo: 'Rückgängig',
};
