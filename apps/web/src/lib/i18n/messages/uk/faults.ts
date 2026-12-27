import type { Translated } from '@minomarkt/shared/translated';

import type { faults as source } from '~/lib/i18n/messages/nl/faults';

export const faults: Translated<typeof source> = {
    general: 'Щось пішло не так. Спробуйте ще раз.',
    retry: 'Спробувати ще раз',
    title: 'Щось пішло не так',
};
