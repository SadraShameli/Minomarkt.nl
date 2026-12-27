import type { signIn as source } from '@minomarkt/emails/texts/nl/sign-in';
import type { Translated } from '@minomarkt/shared/translated';

export const signIn: Translated<typeof source> = {
    button: 'تسجيل الدخول',
    expiry: 'هذا الرابط صالح لمدة {period} ويعمل مرة واحدة فقط.',
    newButton: 'إنشاء حساب',
    newSmallPrint:
        '{expiry} بإنشاء حساب فإنك توافق على <link>سياسة الخصوصية</link>. {notAsked}',
    newText:
        'أهلًا بك! اضغط على الزر أدناه لإنشاء حسابك، وسيتم تسجيل دخولك مباشرة.',
    newTitle: 'أنشئ حسابك',
    text: 'اضغط على الزر أدناه لتسجيل الدخول إلى حسابك في {shop}.',
    textAfterOrder:
        'أهلًا بك! أنشأنا لك حسابًا. اضغط على الزر أدناه لتسجيل الدخول.',
    title: 'رابط تسجيل الدخول',
};
