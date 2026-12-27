import type { Translated } from '@minomarkt/shared/translated';

import type { problems as source } from '~/lib/i18n/messages/nl/problems';

export const problems: Translated<typeof source> = {
    account: {
        addressInUse:
            'هذا البريد الإلكتروني مرتبط بحساب آخر. لم يتغير بريدك الإلكتروني.',
        addressInUseGoogle:
            'يوجد حساب بهذا البريد الإلكتروني. سجل الدخول برابط يصلك بالبريد، ثم اربط Google من بياناتك.',
        askLater: 'طلبات كثيرة جدًا. حاول مرة أخرى لاحقًا.',
        deadLink:
            'هذا الرابط غير صالح أو تم استخدامه من قبل. اطلب رابطًا جديدًا.',
        googleInUse: 'حساب Google هذا مرتبط بحساب آخر.',
        googleUnconfirmed: 'لم يرسل Google بريدًا إلكترونيًا مؤكدًا.',
        messageOff: 'لا يمكننا إرسال هذه الرسالة الآن. تواصل معنا من فضلك.',
        messageOffSignIn:
            'لا يمكننا إرسال رابط الدخول الآن. سجل الدخول بكلمة المرور أو عبر Google.',
        noMailToday:
            'لا يمكننا إرسال رسائل للحسابات اليوم. حاول مرة أخرى غدًا.',
        noMailTodayPassword:
            'بالكاد يمكننا إرسال رسائل للحسابات اليوم. إذا لم تصلك رسالة، فحاول مرة أخرى غدًا.',
        noMailTodaySignIn:
            'لا يمكننا إرسال رابط دخول إليك اليوم. سجل الدخول بكلمة المرور أو عبر Google، أو حاول مرة أخرى غدًا.',
        otherCustomer:
            'لقد سُجل الدخول بحساب آخر في هذه الأثناء. لم يُحفظ أي شيء.',
        passwordTooShort: 'الحد الأدنى لعدد الأحرف: {minimum}.',
        postcodeInvalid: 'الرمز البريدي غير صحيح.',
        postcodeUnavailable:
            'البحث عن العناوين لا يعمل الآن. أدخل الشارع والمدينة بنفسك.',
        postcodeUnknown: 'لم نجد العنوان.',
        signInFailed:
            'البريد الإلكتروني أو كلمة المرور غير صحيحة. يمكنك أيضًا الدخول برابط يصلك بالبريد أو عبر Google.',
        signInFailedGoogle:
            'لم ينجح تسجيل الدخول عبر Google. حاول مرة أخرى أو اختر طريقة أخرى.',
        staffAddress: 'سجل الدخول من العنوان المخصص للموظفين.',
        tooManySignIns: 'محاولات دخول كثيرة جدًا. حاول مرة أخرى بعد بضع دقائق.',
        wrongPassword: 'كلمة المرور غير صحيحة. حاول مرة أخرى.',
    },
};
