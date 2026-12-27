import type { Translated } from '@minomarkt/shared/translated';

import type { dish as source } from '~/lib/i18n/messages/nl/dish';

export const dish: Translated<typeof source> = {
    inPackages: {
        one: 'ضمن هذه الباقة',
        several: 'ضمن هذه الباقات',
    },
    kinds: {
        ayran: '{count, plural, zero {{count} عبوة عيران} one {عبوة عيران} two {عبوتا عيران} few {{count} عبوات عيران} many {{count} عبوة عيران} other {{count} عبوة عيران}}',
        baklava:
            '{count, plural, zero {{count} حصة بقلاوة} one {حصة بقلاوة} two {حصتا بقلاوة} few {{count} حصص بقلاوة} many {{count} حصة بقلاوة} other {{count} حصة بقلاوة}}',
        burger: '{count, plural, zero {{count} قطعة برغر} one {برغر واحد} two {قطعتا برغر} few {{count} قطع برغر} many {{count} قطعة برغر} other {{count} قطعة برغر}}',
        cola: '{count, plural, zero {{count} علبة كولا} one {علبة كولا} two {علبتا كولا} few {{count} علب كولا} many {{count} علبة كولا} other {{count} علبة كولا}}',
        dish: '{count, plural, zero {{count} طبق} one {طبق واحد} two {طبقان} few {{count} أطباق} many {{count} طبقًا} other {{count} طبق}}',
        drink: '{count, plural, zero {{count} مشروب} one {مشروب واحد} two {مشروبان} few {{count} مشروبات} many {{count} مشروبًا} other {{count} مشروب}}',
        fries: '{count, plural, zero {{count} حصة بطاطا مقلية} one {حصة بطاطا مقلية} two {حصتا بطاطا مقلية} few {{count} حصص بطاطا مقلية} many {{count} حصة بطاطا مقلية} other {{count} حصة بطاطا مقلية}}',
        friesOorlog:
            '{count, plural, zero {{count} حصة باتات أورلوخ} one {حصة باتات أورلوخ} two {حصتا باتات أورلوخ} few {{count} حصص باتات أورلوخ} many {{count} حصة باتات أورلوخ} other {{count} حصة باتات أورلوخ}}',
        kapsalon:
            '{count, plural, zero {{count} طبق كابسالون} one {طبق كابسالون} two {طبقا كابسالون} few {{count} أطباق كابسالون} many {{count} طبق كابسالون} other {{count} طبق كابسالون}}',
        nuggets:
            '{count, plural, =1 {ناغتس دجاج} zero {{count} قطعة ناغتس دجاج} one {قطعة ناغتس دجاج} two {قطعتا ناغتس دجاج} few {{count} قطع ناغتس دجاج} many {{count} قطعة ناغتس دجاج} other {{count} قطعة ناغتس دجاج}}',
        pizza: '{count, plural, zero {{count} بيتزا} one {بيتزا واحدة} two {بيتزتان} few {{count} بيتزا} many {{count} بيتزا} other {{count} بيتزا}}',
        platter:
            '{count, plural, zero {{count} طبق رئيسي} one {طبق رئيسي واحد} two {طبقان رئيسيان} few {{count} أطباق رئيسية} many {{count} طبقًا رئيسيًا} other {{count} طبق رئيسي}}',
        salad: '{count, plural, zero {{count} سلطة} one {سلطة واحدة} two {سلطتان} few {{count} سلطات} many {{count} سلطة} other {{count} سلطة}}',
        turkishPizza:
            '{count, plural, zero {{count} قطعة لحم بعجين} one {قطعة لحم بعجين} two {قطعتا لحم بعجين} few {{count} قطع لحم بعجين} many {{count} قطعة لحم بعجين} other {{count} قطعة لحم بعجين}}',
        wings: '{count, plural, zero {{count} جناح دجاج} one {جناح دجاج} two {جناحا دجاج} few {{count} أجنحة دجاج} many {{count} جناح دجاج} other {{count} جناح دجاج}}',
        wrap: '{count, plural, zero {{count} لفافة راب} one {راب واحد} two {لفافتا راب} few {{count} لفائف راب} many {{count} لفافة راب} other {{count} لفافة راب}}',
        wrapOrBun:
            '{count, plural, zero {{count} لفافة راب أو سندويش} one {راب أو سندويش} two {لفافتا راب أو سندويشان} few {{count} لفائف راب أو سندويشات} many {{count} لفافة راب أو سندويشًا} other {{count} لفافة راب أو سندويش}}',
    },
    morePackages: 'باقات أخرى',
    photo: 'صورة {number}',
    photos: 'الصور',
    pickup: {
        collect: {
            text: 'طعامك جاهز وساخن في {place}. موقف السيارات مجاني.',
            title: 'استلم طعامك',
        },
        compose: 'اختر ما تريد لكل طبق. بعدها تنتقل الباقة كاملة إلى سلتك.',
        composeTitle: 'كوّن هذه الباقة',
        halal: {
            text: 'كل لحومنا حلال وتُحضَّر طازجة كل يوم.',
            title: 'حلال ⁦100%⁩',
        },
        moment: 'اختر وقت الاستلام',
        order: {
            text: 'أضف الباقة كاملة إلى سلتك مرة واحدة.',
            title: 'اطلب هذه الباقة',
        },
        title: 'كيف يتم الاستلام',
    },
    productNumber: 'رقم المنتج: {number}',
    receipt: {
        apart: 'عند الطلب منفردًا',
        price: 'سعر الباقة',
        saving: 'ما توفّره مع الباقة',
        title: 'تفاصيل السعر',
    },
    related: 'قد يعجبك أيضًا',
    reviews: {
        about: 'يمكن لأي شخص كتابة تقييم. نقرأ كل تقييم قبل نشره. إذا ظهرت عبارة «مشترٍ موثّق» فقد رأينا من الطلب أن الكاتب اشترى هذا الطبق. ولم نتحقق من ذلك في التقييمات الأخرى. النتيجة هي متوسط كل التقييمات المقبولة التي فيها نجوم.',
        account: 'سيظهر تقييمك بالاسم الموجود في حسابك.',
        agree: 'بنشر التقييم فإنك توافق على <link>سياسة الخصوصية</link>.',
        answer: 'ردّنا',
        average: 'المتوسط {score} من 5 نجوم',
        buyer: 'مشترٍ موثّق',
        count: '{count, plural, zero {{count} تقييم} one {تقييم واحد} two {تقييمان} few {{count} تقييمات} many {{count} تقييمًا} other {{count} تقييم}}',
        fields: {
            email: 'أدخل بريدك الإلكتروني.',
            name: 'أدخل اسمك.',
            stars: 'اختر عدد النجوم.',
            text: 'اكتب تقييمك.',
        },
        google: 'قيّمنا على Google',
        none: 'لا توجد تقييمات بعد. اكتب أول تقييم.',
        send: 'إرسال التقييم',
        stars: '{count, plural, zero {{count} نجمة} one {نجمة واحدة} two {نجمتان} few {{count} نجوم} many {{count} نجمة} other {{count} نجمة}}',
        starsOf: '{stars} من 5 نجوم',
        thanks: 'شكرًا على تقييمك! نراجع كل تقييم قبل نشره.',
        title: 'التقييمات',
        tooLong: 'استخدم {maximum} حرفًا كحد أقصى.',
        tooMany: 'أرسلت عدة تقييمات خلال الساعة الماضية. حاول مرة أخرى لاحقًا.',
        unknownName: 'زبون',
        what: 'ما رأيك؟',
        write: 'اكتب تقييمًا',
        yours: 'تقييمك',
    },
    usage: 'طريقة التحضير',
};
