import type { Translated } from '@minomarkt/shared/translated';

import type { dish as source } from '~/lib/i18n/messages/nl/dish';

export const dish: Translated<typeof source> = {
    inPackages: {
        one: 'ضمن هذه الوجبة',
        several: 'ضمن هذه الوجبات',
    },
    kinds: {
        ayran:
            '{count, plural, zero {{count} عيران} one {عيران واحد} two {عيران عدد 2} few {{count} عيران} many {{count} عيران} other {{count} عيران}}',
        baklava:
            '{count, plural, zero {{count} حصة بقلاوة} one {حصة بقلاوة} two {حصتا بقلاوة} few {{count} حصص بقلاوة} many {{count} حصة بقلاوة} other {{count} حصة بقلاوة}}',
        burger:
            '{count, plural, zero {{count} برغر} one {برغر واحد} two {برغر عدد 2} few {{count} برغر} many {{count} برغر} other {{count} برغر}}',
        cola:
            '{count, plural, zero {{count} كولا} one {كولا واحدة} two {كولا عدد 2} few {{count} كولا} many {{count} كولا} other {{count} كولا}}',
        dish:
            '{count, plural, zero {{count} طبق} one {طبق واحد} two {طبقان} few {{count} أطباق} many {{count} طبقًا} other {{count} طبق}}',
        drink:
            '{count, plural, zero {{count} مشروب} one {مشروب واحد} two {مشروبان} few {{count} مشروبات} many {{count} مشروبًا} other {{count} مشروب}}',
        fries:
            '{count, plural, zero {{count} بطاطا مقلية} one {بطاطا مقلية} two {بطاطا مقلية عدد 2} few {{count} بطاطا مقلية} many {{count} بطاطا مقلية} other {{count} بطاطا مقلية}}',
        friesOorlog:
            '{count, plural, zero {{count} باتات أورلوخ} one {باتات أورلوخ} two {باتات أورلوخ عدد 2} few {{count} باتات أورلوخ} many {{count} باتات أورلوخ} other {{count} باتات أورلوخ}}',
        kapsalon:
            '{count, plural, zero {{count} كابسالون} one {كابسالون واحد} two {كابسالون عدد 2} few {{count} كابسالون} many {{count} كابسالون} other {{count} كابسالون}}',
        nuggets:
            '{count, plural, =1 {ناغتس دجاج} zero {{count} قطعة ناغتس دجاج} one {قطعة ناغتس دجاج} two {قطعتا ناغتس دجاج} few {{count} قطع ناغتس دجاج} many {{count} قطعة ناغتس دجاج} other {{count} قطعة ناغتس دجاج}}',
        pizza:
            '{count, plural, zero {{count} بيتزا} one {بيتزا واحدة} two {بيتزتان} few {{count} بيتزا} many {{count} بيتزا} other {{count} بيتزا}}',
        platter:
            '{count, plural, zero {{count} طبق مشاوي} one {طبق مشاوي} two {طبقا مشاوي} few {{count} أطباق مشاوي} many {{count} طبق مشاوي} other {{count} طبق مشاوي}}',
        salad:
            '{count, plural, zero {{count} سلطة} one {سلطة واحدة} two {سلطتان} few {{count} سلطات} many {{count} سلطة} other {{count} سلطة}}',
        turkishPizza:
            '{count, plural, zero {{count} قطعة لحم بعجين} one {لحم بعجين واحد} two {قطعتا لحم بعجين} few {{count} قطع لحم بعجين} many {{count} قطعة لحم بعجين} other {{count} قطعة لحم بعجين}}',
        wings:
            '{count, plural, zero {{count} جناح دجاج} one {جناح دجاج} two {جناحا دجاج} few {{count} أجنحة دجاج} many {{count} جناح دجاج} other {{count} جناح دجاج}}',
        wrap:
            '{count, plural, zero {{count} راب} one {راب واحد} two {راب عدد 2} few {{count} راب} many {{count} راب} other {{count} راب}}',
        wrapOrBun:
            '{count, plural, zero {{count} راب أو ساندويتش} one {راب أو ساندويتش} two {راب أو ساندويتش عدد 2} few {{count} راب أو ساندويتش} many {{count} راب أو ساندويتش} other {{count} راب أو ساندويتش}}',
    },
    morePackages: 'وجبات أخرى',
    photo: 'صورة {number}',
    photos: 'الصور',
    pickup: {
        collect: {
            text: 'طعامك جاهز وساخن في {place}. موقف السيارات مجاني.',
            title: 'استلم طعامك',
        },
        compose: 'اختر ما تريد لكل طبق. بعدها تنتقل الوجبة كاملة إلى سلتك.',
        composeTitle: 'كوّن هذه الوجبة',
        halal: {
            text: 'كل لحومنا حلال وتُحضَّر طازجة كل يوم.',
            title: 'حلال 100%',
        },
        moment: 'اختر وقت الاستلام',
        order: {
            text: 'أضف الوجبة كاملة إلى سلتك مرة واحدة.',
            title: 'اطلب هذه الوجبة',
        },
        title: 'كيف يتم الاستلام',
    },
    productNumber: 'رقم المنتج: {number}',
    receipt: {
        apart: 'عند الطلب منفردًا',
        price: 'سعر الوجبة',
        saving: 'توفير الوجبة',
        title: 'تفاصيل السعر',
    },
    related: 'قد يعجبك أيضًا',
    reviews: {
        about:
            'يمكن لأي شخص كتابة تقييم. نقرأ كل تقييم قبل نشره. إذا ظهرت عبارة «مشترٍ موثّق» فقد رأينا من الطلب أن الكاتب اشترى هذا الطبق. ولم نتحقق من ذلك في التقييمات الأخرى. النتيجة هي متوسط كل التقييمات المقبولة التي فيها نجوم.',
        account: 'سيظهر تقييمك بالاسم الموجود في حسابك.',
        agree: 'بنشر التقييم فإنك توافق على <link>سياسة الخصوصية</link>.',
        answer: 'ردّنا',
        average: 'المتوسط {score} من 5 نجوم',
        buyer: 'مشترٍ موثّق',
        count:
            '{count, plural, zero {{count} تقييم} one {تقييم واحد} two {تقييمان} few {{count} تقييمات} many {{count} تقييمًا} other {{count} تقييم}}',
        fields: {
            email: 'أدخل بريدك الإلكتروني.',
            name: 'أدخل اسمك.',
            stars: 'اختر عدد النجوم.',
            text: 'اكتب تقييمك.',
        },
        google: 'قيّمنا على Google',
        none: 'لا توجد تقييمات بعد. اكتب أول تقييم.',
        send: 'إرسال التقييم',
        stars:
            '{count, plural, zero {{count} نجمة} one {نجمة واحدة} two {نجمتان} few {{count} نجوم} many {{count} نجمة} other {{count} نجمة}}',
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
