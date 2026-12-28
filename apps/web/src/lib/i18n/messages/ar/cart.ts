import type { Translated } from '@minomarkt/shared/translated';

import type { cart as source } from '~/lib/i18n/messages/nl/cart';

export const cart: Translated<typeof source> = {
    again: {
        added: 'أُضيف من جديد: {count, plural, zero {{count} منتجات} one {منتج واحد} two {منتجان} few {{count} منتجات} many {{count} منتجًا} other {{count} منتج}}.',
        apart: 'منتجات {name} في سلتك كلٌّ على حدة، دون خصم الباقة.',
        notAdded: 'لم يُضف {name}.',
        notAsPackage: 'لا يمكن إضافة {name} كباقة.',
        nothing: 'تعذّرت إضافة أي منتج من هذا الطلب.',
        notPossible: 'تعذّر تكرار هذا الطلب.',
        seeDish: 'عرض {name}',
        seePackage: 'عرض الباقة',
        skipped: 'بعض المنتجات غير متوفرة ولم تُضف: {names}',
    },
    count: '(<number>{count}</number>) {count, plural, zero {منتجات} one {منتج} two {منتجان} few {منتجات} many {منتجًا} other {منتج}}',
    coupon: {
        apply: 'تطبيق',
        label: 'رمز الخصم',
        missing: 'أدخل رمز الخصم.',
    },
    couponFor:
        'رمز الخصم {code} على {pieces, plural, zero {{pieces} منتج} one {منتج واحد} two {منتجين} few {{pieces} منتجات} many {{pieces} منتجًا} other {{pieces} منتج}}',
    dish: 'الطبق',
    empty: {
        button: 'اطلب الطعام',
        text: 'اختر شيئًا لذيذًا من أطباقنا.',
    },
    extras: 'لذيذ مع طلبك',
    favourites: 'الأطباق المفضلة',
    goOn: 'متابعة التصفح',
    line: {
        amount: 'الكمية من {name}',
        change: 'تعديل',
        changeName: 'تعديل: {name}',
        pickupOn: 'الاستلام يوم {day}',
        pieces: 'الكمية: {pieces}',
        remove: 'إزالة {name}',
        removePackage: 'إزالة باقة {name}',
        saving: 'توفر <sum>⁦{amount}⁩</sum>',
    },
    notices: {
        points: 'تغيّر رصيدك من نقاط Mino. تحقق من الخصم.',
        unpaid: 'لم تدفع ثمن هذا الطلب بعد.',
    },
    overview: {
        checkOut: 'إتمام الطلب',
        firstPickup: 'أقرب وقت استلام: {day} · {time}',
        noServiceCosts: 'بدون رسوم خدمة عند الاستلام',
        noTimes: 'لا توجد أوقات متاحة. <link>تواصل معنا.</link>',
        title: 'الملخص',
    },
    packages: 'اكتشف باقاتنا',
    placed: 'عرض طلبك',
    points: {
        guest: 'إذا كان لديك حساب، تجمع نقاط Mino مع كل طلب.',
        guestEarns:
            'إذا كان لديك حساب، تجمع بهذا الطلب (<points>{earned}</points>) {earned, plural, zero {نقاط Mino} one {نقطة Mino} two {نقطتي Mino} few {نقاط Mino} many {نقطة Mino} other {نقطة Mino}} (<sum>⁦{amount}⁩</sum>).',
        memberEarns:
            'تجمع بهذا الطلب (<points>{earned}</points>) {earned, plural, zero {نقاط Mino} one {نقطة Mino} two {نقطتي Mino} few {نقاط Mino} many {نقطة Mino} other {نقطة Mino}} (<sum>⁦{amount}⁩</sum>).',
        needed: 'بقيت (<points>{needed}</points>) {needed, plural, zero {نقاط} one {نقطة} two {نقطتان} few {نقاط} many {نقطة} other {نقطة}} لخصم <sum>⁦{amount}⁩</sum>',
        progress: 'التقدم نحو خصم نقاط Mino',
        progressValue:
            'النقاط: {balance} من {goal, plural, zero {{goal} نقطة} one {نقطة واحدة} two {نقطتين} few {{goal} نقاط} many {{goal} نقطة} other {{goal} نقطة}}',
        signIn: 'سجّل الدخول أو أنشئ حسابًا',
        spend: 'استبدال النقاط',
        spendable:
            'لديك {balance, plural, zero {{balance} نقطة Mino} one {نقطة Mino واحدة} two {نقطتا Mino} few {{balance} نقاط Mino} many {{balance} نقطة Mino} other {{balance} نقطة Mino}}. {balance, plural, zero {استبدلها} one {استبدلها} two {استبدلهما} few {استبدلها} many {استبدلها} other {استبدلها}} بخصم <sum>⁦{amount}⁩</sum>.',
    },
    retry: 'حاول مرة أخرى',
    updated:
        'تم تحديث السلة: {count, plural, zero {{count} منتجات} one {منتج واحد} two {منتجان} few {{count} منتجات} many {{count} منتجًا} other {{count} منتج}}، المجموع ⁦{total}⁩',
    welcome: {
        applied: 'خصم الترحيب موجود بالفعل في سلتك.',
        available: 'يُطبَّق تلقائيًا في سلتك.',
        conditions: {
            first: 'لأول طلب لك عبر الإنترنت من Mino.',
            last: 'فقط عند الطلب عبر الإنترنت والاستلام من المطعم، ولا يُجمع مع رموز خصم أخرى.',
            minimum: 'عندما تبلغ قيمة المنتجات ⁦{amount}⁩ أو أكثر.',
            until: 'صالح حتى {date}.',
        },
        copied: 'تم النسخ',
        copy: 'نسخ',
        discount: 'خصم',
        label: 'خصم ⁦{amount}⁩',
        orCode: 'أو استخدم الرمز',
        order: 'اختر أطباقك',
        selected: 'تم التحديد',
        title: 'أهلًا بك في Mino',
        toCart: 'عرض سلتك',
        used: 'خصم الترحيب صالح لأول طلب لك عبر الإنترنت فقط.',
    },
};
