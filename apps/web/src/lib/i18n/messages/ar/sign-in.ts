import type { Translated } from '@minomarkt/shared/translated';

import type { signIn as source } from '~/lib/i18n/messages/nl/sign-in';

export const signIn: Translated<typeof source> = {
    benefits: {
        addresses: {
            text: 'احفظ عدة عناوين لإتمام الطلب بشكل أسرع.',
            title: 'العناوين',
        },
        points: {
            text: 'اجمع نقاط Mino مع كل طلب واستبدلها بخصم.',
            title: 'نقاط Mino',
        },
        saved: {
            text: 'احفظ أطباقك المفضلة لتجدها وتطلبها بسرعة لاحقًا.',
            title: 'المفضلة',
        },
        title: 'مع حساب',
    },
    needsScripts:
        'تحتاج هذه الصفحة إلى JavaScript من أجل حسابك. فعّله وحاول مرة أخرى.',
};
