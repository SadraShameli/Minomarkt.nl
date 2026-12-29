import type { Translated } from '@minomarkt/shared/translated';

import type { faults as source } from '~/lib/i18n/messages/nl/faults';

export const faults: Translated<typeof source> = {
    call: 'Anrufen: {phone}',
    confirmHuman: 'Bestätige, dass du kein Roboter bist.',
    general: 'Etwas ist schiefgelaufen. Versuch es noch einmal.',
    leaveAnyway: 'Trotzdem verlassen',
    leaveTitle: 'Diese Seite verlassen?',
    missingPart: 'Dieser Teil konnte nicht geladen werden.',
    noInternet: 'Keine Internetverbindung. Versuch es gleich noch einmal.',
    notVerified:
        'Wir konnten nicht prüfen, ob du kein Roboter bist. Versuche es noch einmal.',
    number: 'Fehlernummer:',
    outdated:
        'Der Shop wurde gerade aktualisiert. Lade die Seite neu und versuch es noch einmal.',
    page: 'Diese Seite konnte nicht geladen werden. Versuch es noch einmal oder ruf uns an.',
    reload: 'Seite neu laden',
    reloadAnyway: 'Trotzdem neu laden',
    retry: 'Noch einmal versuchen',
    stay: 'Bleiben',
    title: 'Etwas ist schiefgelaufen',
    tooSlow:
        'Das dauert zu lange. Prüf deine Internetverbindung und versuch es noch einmal.',
    typedIsLost: 'Was du eingegeben hast, geht dann verloren.',
    undo: 'Rückgängig',
};
