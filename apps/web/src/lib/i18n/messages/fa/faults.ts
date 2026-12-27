import type { Translated } from '@minomarkt/shared/translated';

import type { faults as source } from '~/lib/i18n/messages/nl/faults';

export const faults: Translated<typeof source> = {
    general: 'مشکلی پیش آمد. دوباره امتحان کنید.',
    retry: 'دوباره امتحان کنید',
    title: 'مشکلی پیش آمد',
};
