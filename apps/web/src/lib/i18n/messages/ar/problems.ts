import type { Translated } from '@minomarkt/shared/translated';

import type { problems as source } from '~/lib/i18n/messages/nl/problems';

export const problems: Translated<typeof source> = {
    shop: {
        allergens: 'يحتوي {item} على مسببات حساسية تريد تجنبها: {names}.',
        alreadyOrdered: 'لقد أرسلت هذا الطلب من قبل.',
        busy: 'هناك ضغط كبير الآن. حاول مرة أخرى بعد بضع ثوانٍ.',
        cartEmpty: 'سلة طلباتك فارغة',
        checkDetails: 'تحقق من بياناتك وحاول مرة أخرى.',
        choiceOff: 'اختيارك في {group} لم يعد متوفرًا. اختر شيئًا آخر.',
        choiceRequired: 'اختر شيئًا من {group}.',
        choiceTooFew:
            'اختر {minimum, plural, zero {{minimum} خيارات} one {خيارًا واحدًا} two {خيارين} few {{minimum} خيارات} many {{minimum} خيارًا} other {{minimum} خيار}} على الأقل من {group}.',
        choiceTooMany:
            'يمكنك اختيار {maximum, plural, zero {{maximum} خيارات} one {خيارًا واحدًا} two {خيارين} few {{maximum} خيارات} many {{maximum} خيارًا} other {{maximum} خيار}} كحد أقصى من {group}.',
        confirmPickup: 'قبل المتابعة، أكّد أنك ستستلم هذا الطلب بنفسك.',
        coupon: {
            alreadyAdded: 'رمز الخصم «{code}» مطبّق بالفعل.',
            email: 'لاستخدام رمز الخصم «{code}»، أدخل بريدًا إلكترونيًا صحيحًا عند إتمام الطلب.',
            expired: 'رمز الخصم «{code}» انتهت صلاحيته.',
            maximum: 'رمز الخصم «{code}» صالح حتى {amount}.',
            minimum: 'رمز الخصم «{code}» صالح ابتداءً من {amount}.',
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
                'رمز الخصم «{code}» صالح ابتداءً من {amount}، لذلك أُزيل من طلبك.',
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
            'الحد الأقصى لكل طلب: {maximum, plural, zero {{maximum} منتجات} one {منتج واحد} two {منتجان} few {{maximum} منتجات} many {{maximum} منتجًا} other {{maximum} منتج}}. كل طبق في الوجبة يُحسب.',
        lineGone: 'هذا الطبق لم يعد في سلتك.',
        noTimes: 'لا توجد أوقات استلام الآن. تواصل معنا.',
        off: '{name} غير متوفر حاليًا.',
        orderingOff: 'الطلب عبر الإنترنت متوقف حاليًا.',
        orderingOffUntil:
            'الطلب عبر الإنترنت متوقف حاليًا. يمكنك الطلب من جديد ابتداءً من {day} الساعة {time}.',
        packageGone: 'هذه الوجبة لم تعد متوفرة.',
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
        timeFull: 'للأسف امتلأ هذا الوقت قبل لحظات. اختر وقتًا آخر.',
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
                'خصم الترحيب صالح ابتداءً من {amount}. عندما تتجاوز هذا المبلغ من جديد يعود الخصم تلقائيًا.',
            removed: 'أُزيل خصم الترحيب.',
            standsAlone:
                'أُزيل خصم الترحيب: رمز الخصم «{code}» لا يمكن جمعه مع رمز آخر.',
        },
    },
};
