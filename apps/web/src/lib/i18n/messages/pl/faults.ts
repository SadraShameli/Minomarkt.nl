import type { Translated } from '@minomarkt/shared/translated';

import type { faults as source } from '~/lib/i18n/messages/nl/faults';

export const faults: Translated<typeof source> = {
    call: 'Zadzwoń: {phone}',
    general: 'Coś poszło nie tak. Spróbuj ponownie.',
    page: 'Nie udało się wczytać tej strony. Spróbuj ponownie albo zadzwoń.',
    retry: 'Spróbuj ponownie',
    title: 'Coś poszło nie tak',
};
