import type { Translated } from '@minomarkt/shared/translated';

import type { findability as source } from '~/lib/i18n/messages/nl/findability';

export const findability: Translated<typeof source> = {
    descriptions: {
        category:
            '{name}: اطلب عبر الإنترنت من {shop} {town} واستلم طلبك بنفسك.',
        dish: 'اطلب عبر الإنترنت من {shop} {town} واستلم طعامك بنفسك.',
        tag: 'هذه أطباقنا التي تحمل علامة «{name}».',
        term: {
            allergen:
                'مسبب الحساسية المسجل في هذه الأطباق: {name}. إذا كانت لديك حساسية، فتواصل معنا قبل الطلب.',
            diet: 'اطّلع على أطباقنا المصنفة ضمن «{name}». تحدث معنا عن احتياجاتك الغذائية الخاصة قبل الطلب.',
            ingredient:
                'اطّلع على أطباقنا التي تحتوي على هذا المكوّن: {name}. تحقق من المكونات والخيارات في كل طبق.',
        },
    },
    structured: {
        menu: 'قائمة طعام {shop}',
        parking: 'موقف سيارات مجاني',
        summary:
            '{shop} {town}: بيتزا وبرغر وكابسالون حلال للاستلام، وسوبرماركت تركي وإيراني فيه جزار حلال.',
    },
    titles: {
        missing: 'الصفحة غير موجودة',
        order: 'اطلب {name} {town}',
        page: 'الصفحة {page}',
        search: 'نتائج البحث عن «{word}»',
    },
    town: 'في {city, select, Alkmaar {ألكمار} other {{city}}}',
};
