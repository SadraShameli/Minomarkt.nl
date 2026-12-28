import type { account as source } from '@minomarkt/emails/texts/nl/account';
import type { Translated } from '@minomarkt/shared/translated';

export const account: Translated<typeof source> = {
    changeConfirm: {
        expiry: 'هذا الرابط صالح لمدة {period} ويعمل مرة واحدة فقط.',
        text: 'اضغط على الزر أدناه لاستخدام هذا البريد الإلكتروني في حسابك لدى {shop}. افعل ذلك على الجهاز الذي سجلت الدخول عليه. حتى ذلك الحين يبقى بريدك القديم ساريًا.',
        title: 'أكّد بريدك الإلكتروني الجديد',
    },
    changed: {
        help: 'لم تكن أنت؟ إذن تواصل معنا على ⁦<phone></phone>⁩ أو <email></email>.',
        text: 'تم تغيير البريد الإلكتروني لحسابك.',
        title: 'تم تغيير بريدك الإلكتروني',
    },
    changeNotice: {
        button: 'لم أكن أنا',
        expiry: 'بهذا الزر تستعيد بريدك القديم، حتى لو تم تغييره. الزر صالح لمدة {period} ويعمل مرة واحدة فقط.',
        text: 'طُلب تغيير البريد الإلكتروني لحسابك لدى {shop} إلى {email}. هل كنت أنت؟ إذن لا داعي لفعل أي شيء.',
        title: 'يجري تغيير بريدك الإلكتروني',
    },
    confirm: {
        button: 'تأكيد البريد الإلكتروني',
        ignore: 'يمكنك تجاهل هذه الرسالة.',
        subject: 'أكّد بريدك الإلكتروني لدى {shop}',
        text: 'بعد أن تؤكد أن {email} هو بريدك، سنضيف طلباتك السابقة إلى حسابك.',
        title: 'أكّد بريدك الإلكتروني',
    },
    created: {
        button: 'عيّن كلمة المرور',
        link: 'عرض حسابي',
        subject: 'تم إنشاء حسابك لدى {shop}!',
        text: 'شكرًا لإنشاء حساب لدى {shop}.',
        title: 'أهلًا بك في {shop}',
    },
    linkExpiry: 'هذا الرابط صالح لمدة {period} ويعمل مرة واحدة فقط.',
    passwordChanged: {
        help: 'لم تكن أنت؟ إذن تواصل معنا فورًا.',
        text: 'تم تغيير كلمة المرور لحسابك لدى {shop}.',
        title: 'تم تغيير كلمة المرور',
    },
    passwordReset: {
        button: 'تعيين كلمة مرور جديدة',
        subject: 'أعد تعيين كلمة المرور لدى {shop}',
        text: 'وصلنا طلب لكلمة مرور جديدة لحسابك لدى {shop}.',
        title: 'أعد تعيين كلمة المرور',
    },
};
