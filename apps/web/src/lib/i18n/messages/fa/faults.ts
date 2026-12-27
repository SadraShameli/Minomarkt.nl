import type { Translated } from '@minomarkt/shared/translated';

import type { faults as source } from '~/lib/i18n/messages/nl/faults';

export const faults: Translated<typeof source> = {
    general: 'مشکلی پیش آمد. دوباره امتحان کنید.',
    missingPart: 'این بخش باز نشد.',
    outdated:
        'سایت همین الان به‌روز شد. صفحه را دوباره باز کنید و امتحان کنید.',
    reload: 'بارگذاری دوباره صفحه',
    retry: 'دوباره امتحان کنید',
    title: 'مشکلی پیش آمد',
    tooSlow: 'خیلی طول کشید. اینترنتتان را بررسی کنید و دوباره امتحان کنید.',
    undo: 'برگرداندن',
};
