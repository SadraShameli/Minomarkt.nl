import type { Translated } from '@minomarkt/shared/translated';

import type { faults as source } from '~/lib/i18n/messages/nl/faults';

export const faults: Translated<typeof source> = {
    general: 'Coś poszło nie tak. Spróbuj ponownie.',
    missingPart: 'Nie udało się wczytać tej części.',
    outdated:
        'Strona została właśnie odświeżona. Wczytaj ją ponownie i spróbuj jeszcze raz.',
    reload: 'Odśwież stronę',
    retry: 'Spróbuj ponownie',
    title: 'Coś poszło nie tak',
    tooSlow: 'To trwa zbyt długo. Sprawdź internet i spróbuj ponownie.',
    undo: 'Cofnij',
};
