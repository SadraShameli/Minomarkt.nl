import type { Translated } from '@minomarkt/shared/translated';

import type { faults as source } from '~/lib/i18n/messages/nl/faults';

export const faults: Translated<typeof source> = {
    call: 'اتصل: ⁦{phone}⁩',
    confirmHuman: 'أكّد أنك لست روبوتًا.',
    general: 'حدث خطأ ما. حاول مرة أخرى.',
    leaveAnyway: 'غادر على أي حال',
    leaveTitle: 'هل تريد مغادرة هذه الصفحة؟',
    missingPart: 'تعذّر تحميل هذا الجزء.',
    noInternet: 'لا يوجد اتصال بالإنترنت. حاول مرة أخرى بعد قليل.',
    notVerified: 'تعذّر التحقق من أنك لست روبوتًا. حاول مرة أخرى.',
    number: 'رقم الخطأ:',
    outdated: 'تم تحديث المتجر للتو. أعد تحميل الصفحة وحاول مرة أخرى.',
    page: 'تعذّر تحميل هذه الصفحة. حاول مرة أخرى أو اتصل بنا.',
    reload: 'إعادة تحميل الصفحة',
    reloadAnyway: 'أعد التحميل على أي حال',
    retry: 'حاول مرة أخرى',
    stay: 'ابقَ هنا',
    title: 'حدث خطأ ما',
    tooSlow: 'يستغرق هذا وقتًا طويلًا. تحقق من الإنترنت وحاول مرة أخرى.',
    typedIsLost: 'ستفقد ما كتبته.',
    undo: 'تراجع',
};
