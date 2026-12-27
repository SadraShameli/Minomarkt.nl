import type { Translated } from '@minomarkt/shared/translated';

import type { faults as source } from '~/lib/i18n/messages/nl/faults';

export const faults: Translated<typeof source> = {
    general: 'حدث خطأ ما. حاول مرة أخرى.',
    missingPart: 'تعذّر تحميل هذا الجزء.',
    outdated: 'تم تحديث المتجر للتو. أعد تحميل الصفحة وحاول مرة أخرى.',
    reload: 'إعادة تحميل الصفحة',
    retry: 'حاول مرة أخرى',
    title: 'حدث خطأ ما',
    tooSlow: 'يستغرق هذا وقتًا طويلًا. تحقق من الإنترنت وحاول مرة أخرى.',
    undo: 'تراجع',
};
