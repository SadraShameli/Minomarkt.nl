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
    shop: {
        allergens: 'يحتوي {item} على مسببات حساسية تريد تجنبها: {names}.',
        alreadyOrdered: 'لقد أرسلت هذا الطلب من قبل.',
        busy: 'هناك ضغط كبير الآن. حاول مرة أخرى بعد بضع ثوانٍ.',
        cartEmpty: 'سلة طلباتك فارغة',
        checkDetails: 'تحقق من بياناتك وحاول مرة أخرى.',
        choiceOff: 'اختيارك في {group} لم يعد متوفرًا. اختر شيئًا آخر.',
        choiceRequired: 'اختر خيارًا إضافيًا من {group}.',
        choiceTooFew:
            'اختر {minimum, plural, zero {{minimum} خيارات} one {خيارًا واحدًا} two {خيارين} few {{minimum} خيارات} many {{minimum} خيارًا} other {{minimum} خيار}} على الأقل من {group}.',
        choiceTooMany:
            'يمكنك اختيار {maximum, plural, zero {{maximum} خيارات} one {خيار واحد} two {خيارين} few {{maximum} خيارات} many {{maximum} خيارًا} other {{maximum} خيار}} كحد أقصى من {group}.',
        confirmPickup: 'قبل المتابعة، أكّد أنك ستستلم هذا الطلب بنفسك.',
        coupon: {
            alreadyAdded: 'رمز الخصم «{code}» مطبّق بالفعل.',
            email: 'لاستخدام رمز الخصم «{code}»، أدخل بريدًا إلكترونيًا صحيحًا عند إتمام الطلب.',
            expired: 'رمز الخصم «{code}» انتهت صلاحيته.',
            maximum: 'الحد الأقصى لاستخدام رمز الخصم «{code}» هو ⁦{amount}⁩.',
            minimum: 'رمز الخصم «{code}» صالح ابتداءً من ⁦{amount}⁩.',
            notForAll: 'رمز الخصم «{code}» لا يسري على كل ما في سلتك.',
            notForThese:
                'رمز الخصم «{code}» لا يسري على المنتجات التي في سلتك.',
            notOnOffer: 'رمز الخصم «{code}» لا يسري على العروض.',
            notYet: 'رمز الخصم «{code}» غير صالح.',
            standsAlone:
                'رمز الخصم «{code}» مطبّق بالفعل ولا يمكن جمعه مع رمز آخر.',
            unknown: 'رمز الخصم «{code}» غير موجود.',
            used: 'رمز الخصم «{code}» استُخدم بأقصى عدد مسموح به.',
        },
        couponGone: {
            gone: 'رمز الخصم «{code}» أُزيل من سلتك.',
            minimum:
                'رمز الخصم «{code}» صالح ابتداءً من ⁦{amount}⁩، لذلك أُزيل من طلبك.',
            otherCode:
                'رمز الخصم «{code}» أُزيل من سلتك: رمز الخصم «{other}» لا يمكن جمعه مع رمز آخر.',
            points: 'أُزيل خصم نقاط Mino: رمز الخصم «{code}» لا يمكن جمعه مع نقاط Mino.',
            reason: 'رمز الخصم «{code}» أُزيل من سلتك: {reason}',
            sameCode:
                'رمز الخصم «{code}» أُزيل من سلتك: لا يمكن جمع هذا الرمز مع رمز آخر.',
        },
        dishMaximum: '{maximum}× {name} كحد أقصى لكل طلب.',
        gone: '{name} لم يعد متوفرًا.',
        itemsMaximum:
            'الحد الأقصى لكل طلب: {maximum, plural, zero {{maximum} منتجات} one {منتج واحد} two {منتجان} few {{maximum} منتجات} many {{maximum} منتجًا} other {{maximum} منتج}}. كل طبق في الباقة يُحسب.',
        lineGone: 'هذا الطبق لم يعد في سلتك.',
        noTimes: 'لا توجد أوقات استلام الآن. تواصل معنا.',
        off: '{name} غير متوفر حاليًا.',
        orderingOff: 'الطلب عبر الإنترنت متوقف حاليًا.',
        orderingOffUntil:
            'الطلب عبر الإنترنت متوقف حاليًا. يمكنك الطلب من جديد ابتداءً من {moment}.',
        packageGone: 'هذه الباقة لم تعد متوفرة.',
        paymentFailed:
            'لم نتمكن من بدء الدفع. حاول مرة أخرى أو اختر طريقة دفع أخرى. إذا تكرر ذلك، تواصل معنا.',
        paymentWaits: 'نجهّز عملية الدفع. يستغرق ذلك بضع ثوانٍ.',
        points: 'لا يمكن استبدال نقاط Mino الآن.',
        pointsGone:
            'تغيّر رصيدك من نقاط Mino قبل لحظات ولم يعد يكفي لهذا الخصم. أزلنا الخصم، فتحقق من المجموع وأرسل طلبك مرة أخرى.',
        preorderClosed: 'انتهى وقت الطلب المسبق لـ {name}.',
        preorderDays:
            'في سلتك طلبات مسبقة لأيام استلام مختلفة. أرسل طلبًا منفصلًا لكل يوم.',
        required: {
            email: 'أدخل بريدك الإلكتروني.',
            firstName: 'أدخل اسمك الأول.',
            lastName: 'أدخل اسم عائلتك.',
            note: 'اكتب ملاحظة.',
            phone: 'أدخل رقم هاتفك.',
        },
        stockGone: 'نفد {name}.',
        stockLow: 'بقي فقط {left}× {name}.',
        timeFull: 'للأسف حُجزت كل الأماكن لهذا الموعد للتو. اختر موعدًا آخر.',
        timeMissing: 'اختر وقت الاستلام لإتمام الطلب.',
        timeOff: 'وقت الاستلام هذا غير متاح. اختر وقتًا آخر.',
        tooLong:
            'استخدم {maximum, plural, zero {{maximum} أحرف} one {حرفًا واحدًا} two {حرفين} few {{maximum} أحرف} many {{maximum} حرفًا} other {{maximum} حرف}} كحد أقصى.',
        tooMany: 'طلبات كثيرة جدًا. حاول لاحقًا.',
        totalChanged: 'تغيّر طلبك',
        validPhone: 'أدخل رقم هاتف صحيحًا.',
        weightMaximum: '{maximum} كغ كحد أقصى لكل طلب.',
        welcome: {
            firstOrder:
                'خصم الترحيب صالح لأول طلب لك عبر الإنترنت فقط. أزلنا الرمز، فتحقق من المجموع الجديد واطلب مرة أخرى.',
            minimum:
                'خصم الترحيب صالح ابتداءً من ⁦{amount}⁩. عندما تتجاوز هذا المبلغ من جديد يعود الخصم تلقائيًا.',
            removed: 'أُزيل خصم الترحيب.',
            standsAlone:
                'أُزيل خصم الترحيب: رمز الخصم «{code}» لا يمكن جمعه مع رمز آخر.',
        },
    },
};
