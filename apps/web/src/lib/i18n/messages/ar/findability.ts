import type { Translated } from '@minomarkt/shared/translated';

import type { findability as source } from '~/lib/i18n/messages/nl/findability';

export const findability: Translated<typeof source> = {
    descriptions: {
        category:
            'تصفّح تشكيلتنا من {name}. اطلب عبر الإنترنت واستلم طلبك من {shop} {town}.',
        dish: 'اطلب عبر الإنترنت من {shop} {town} واستلم طعامك بنفسك.',
        tag: 'هذه أطباقنا التي تحمل علامة «{name}».',
        term: {
            allergen:
                'مسبب الحساسية المسجل في هذه الأطباق: {name}. إذا كانت لديك حساسية، فتواصل معنا قبل الطلب.',
            diet: 'اطّلع على أطباقنا المصنفة ضمن «{name}». تحدث معنا عن احتياجاتك الغذائية الخاصة قبل الطلب.',
            ingredient:
                'اطّلع على الأطباق التي يرد فيها {name} ضمن المكوّنات. تحقّق من مكوّنات كل طبق والخيارات المتاحة له.',
        },
    },
    structured: {
        menu: 'قائمة طعام {shop}',
        parking: 'موقف سيارات مجاني',
        restaurant:
            '{shop} {town}: بيتزا ودونر وبرغر وكابسالون وأطباق مشاوي حلال للاستلام.',
        summary:
            '{shop} {town}: بيتزا وبرغر وكابسالون حلال للاستلام، وسوبرماركت وبقالة للمنتجات التركية والفارسية مع قسم للحوم الحلال.',
    },
    titles: {
        missing: 'الصفحة غير موجودة',
        order: 'اطلب {name} {town}',
        page: 'الصفحة {page}',
        search: 'نتائج البحث عن «{word}»',
    },
    town: 'في {city, select, Alkmaar {ألكمار} other {{city}}}',
};
