import type { Translated } from '@minomarkt/shared/translated';

import type { faults as source } from '~/lib/i18n/messages/nl/faults';

export const faults: Translated<typeof source> = {
    call: 'تماس: ⁦{phone}⁩',
    confirmHuman: 'تأیید کنید که ربات نیستید.',
    general: 'مشکلی پیش آمد. دوباره امتحان کنید.',
    leaveAnyway: 'با این حال خارج شوید',
    leaveTitle: 'از این صفحه خارج می‌شوید؟',
    missingPart: 'این بخش باز نشد.',
    noInternet: 'اینترنت وصل نیست. کمی بعد دوباره امتحان کنید.',
    notVerified: 'نتوانستیم بررسی کنیم که ربات نیستید. دوباره تلاش کنید.',
    number: 'شماره خطا:',
    outdated:
        'سایت همین الان به‌روز شد. صفحه را دوباره باز کنید و امتحان کنید.',
    page: 'این صفحه باز نشد. دوباره امتحان کنید یا با ما تماس بگیرید.',
    reload: 'بارگذاری دوباره صفحه',
    reloadAnyway: 'با این حال، دوباره بارگذاری کنید',
    retry: 'دوباره امتحان کنید',
    stay: 'بمانید',
    title: 'مشکلی پیش آمد',
    tooSlow: 'خیلی طول کشید. اینترنتتان را بررسی کنید و دوباره امتحان کنید.',
    typedIsLost: 'آنچه نوشته‌اید پاک می‌شود.',
    undo: 'برگرداندن',
};
