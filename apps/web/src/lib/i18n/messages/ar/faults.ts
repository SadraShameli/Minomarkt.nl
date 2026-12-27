import type { Translated } from '@minomarkt/shared/translated';

import type { faults as source } from '~/lib/i18n/messages/nl/faults';

export const faults: Translated<typeof source> = {
    call: 'اتصل: {phone}',
    general: 'حدث خطأ ما. حاول مرة أخرى.',
    page: 'تعذّر تحميل هذه الصفحة. حاول مرة أخرى أو اتصل بنا.',
    retry: 'حاول مرة أخرى',
    title: 'حدث خطأ ما',
};
