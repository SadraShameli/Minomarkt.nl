import type { privacy as source } from '@minomarkt/emails/texts/nl/privacy';
import type { Translated } from '@minomarkt/shared/translated';

export const privacy: Translated<typeof source> = {
    confirm: {
        button: 'تأكيد الطلب',
        copyText: 'طلبت نسخة من بياناتك. أكّد أنك أنت من طلبها.',
        eraseKept:
            'يجب أن نحتفظ بمبالغ طلباتك وأطباقها لمدة 7 سنوات لأغراض الضرائب، لكننا نحذف منها اسمك وبيانات الاتصال بك.',
        eraseText: 'طلبت حذف بياناتك. أكّد أنك أنت من طلب ذلك.',
        subject: 'أكّد طلبك',
        title: 'أكّد أنك أنت من طلب ذلك',
    },
    erased: {
        kept: 'نحتفظ فقط بمبالغ طلباتك وأطباقها لأن مصلحة الضرائب تطلب ذلك. لم يعد معها اسمك ولا بيانات الاتصال بك.',
        text: 'تم حذف بياناتك.',
        title: 'تم حذف بياناتك',
    },
    ready: {
        button: 'تنزيل البيانات',
        notAsked: 'لم تطلب هذا؟ إذن تواصل معنا من فضلك.',
        text: 'نسخة بياناتك جاهزة. يمكنك تنزيل الملف لمدة {period}.',
        title: 'بياناتك جاهزة',
    },
};
