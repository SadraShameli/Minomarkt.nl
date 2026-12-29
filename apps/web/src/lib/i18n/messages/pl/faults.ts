import type { Translated } from '@minomarkt/shared/translated';

import type { faults as source } from '~/lib/i18n/messages/nl/faults';

export const faults: Translated<typeof source> = {
    call: 'Zadzwoń: {phone}',
    confirmHuman: 'Potwierdź, że nie jesteś robotem.',
    general: 'Coś poszło nie tak. Spróbuj ponownie.',
    leaveAnyway: 'Mimo to wyjdź',
    leaveTitle: 'Opuścić tę stronę?',
    missingPart: 'Nie udało się wczytać tej części.',
    noInternet: 'Brak internetu. Spróbuj ponownie za chwilę.',
    notVerified:
        'Nie udało się sprawdzić, czy nie jesteś robotem. Spróbuj ponownie.',
    number: 'Numer błędu:',
    outdated:
        'Właśnie zaktualizowaliśmy sklep. Odśwież stronę i spróbuj jeszcze raz.',
    page: 'Nie udało się wczytać tej strony. Spróbuj ponownie albo zadzwoń.',
    reload: 'Odśwież stronę',
    reloadAnyway: 'Odśwież mimo to',
    retry: 'Spróbuj ponownie',
    stay: 'Zostań',
    title: 'Coś poszło nie tak',
    tooSlow: 'To trwa zbyt długo. Sprawdź internet i spróbuj ponownie.',
    typedIsLost: 'Stracisz to, co zostało wpisane.',
    undo: 'Cofnij',
};
