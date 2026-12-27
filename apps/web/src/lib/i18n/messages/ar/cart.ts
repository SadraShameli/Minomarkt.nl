import type { Translated } from '@minomarkt/shared/translated';

import type { cart as source } from '~/lib/i18n/messages/nl/cart';

export const cart: Translated<typeof source> = {
    again: {
        added: 'أُضيف من جديد: {count, plural, zero {{count} منتجات} one {منتج واحد} two {منتجان} few {{count} منتجات} many {{count} منتجًا} other {{count} منتج}}.',
        apart: 'منتجات {name} في سلتك كلٌّ على حدة، دون خصم الوجبة.',
        notAdded: 'لم يُضف {name}.',
        notAsPackage: 'لا يمكن إضافة {name} كوجبة توفير.',
        nothing: 'تعذّرت إضافة أي منتج من هذا الطلب.',
        notPossible: 'تعذّر تكرار هذا الطلب.',
        seeDish: 'عرض {name}',
        seePackage: 'عرض الوجبة',
        skipped: 'بعض المنتجات غير متوفرة ولم تُضف: {names}',
    },
    amounts: {
        coupon: 'رمز الخصم {code}',
        couponFor:
            'رمز الخصم {code} على {pieces, plural, zero {{pieces} منتجات} one {منتج واحد} two {منتجان} few {{pieces} منتجات} many {{pieces} منتجًا} other {{pieces} منتج}}',
        deposit: 'تأمين العبوة',
        depositInside: 'منها تأمين العبوة',
        points: 'نقاط Mino',
        subtotal: 'المجموع الفرعي',
        total: 'المجموع',
    },
    count: '<number>{count}</number> {count, plural, zero {منتجات} one {منتج} two {منتج} few {منتجات} many {منتجًا} other {منتج}}',
    coupon: {
        apply: 'تطبيق',
        label: 'رمز الخصم',
        missing: 'أدخل رمز الخصم.',
    },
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
        removePackage: 'إزالة وجبة {name}',
        saving: 'توفر <amount>{amount}</amount>',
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
    packages: 'اكتشف وجبات التوفير',
    period: {
        both: '{days, plural, zero {{days} أيام} one {يوم واحد} two {يومان} few {{days} أيام} many {{days} يومًا} other {{days} يوم}}، ومع حساب {accountDays, plural, zero {{accountDays} أيام} one {يوم واحد} two {يومان} few {{accountDays} أيام} many {{accountDays} يومًا} other {{accountDays} يوم}}',
        same: '{days, plural, zero {{days} أيام} one {يوم واحد} two {يومان} few {{days} أيام} many {{days} يومًا} other {{days} يوم}}',
    },
    placed: 'عرض طلبك',
    points: {
        guest: 'مع حساب تجمع نقاط Mino مع كل طلب.',
        guestEarns:
            'مع حساب تجمع <points>{earned}</points> {earned, plural, zero {نقاط Mino} one {نقطة Mino} two {نقطة Mino} few {نقاط Mino} many {نقطة Mino} other {نقطة Mino}} (<amount>{amount}</amount>) بهذا الطلب.',
        memberEarns:
            'تجمع بهذا الطلب <points>{earned}</points> {earned, plural, zero {نقاط Mino} one {نقطة Mino} two {نقطة Mino} few {نقاط Mino} many {نقطة Mino} other {نقطة Mino}} (<amount>{amount}</amount>).',
        needed: 'بقي <points>{needed}</points> {needed, plural, zero {نقاط} one {نقطة} two {نقطة} few {نقاط} many {نقطة} other {نقطة}} لخصم <amount>{amount}</amount>',
        progress: 'التقدم نحو خصم نقاط Mino',
        progressValue:
            '{balance} من {goal} {goal, plural, zero {نقاط} one {نقطة} two {نقطة} few {نقاط} many {نقطة} other {نقطة}}',
        signIn: 'سجّل الدخول أو أنشئ حسابًا',
        spend: 'استبدال النقاط',
        spendable:
            'لديك {balance} {balance, plural, zero {نقاط Mino} one {نقطة Mino} two {نقطة Mino} few {نقاط Mino} many {نقطة Mino} other {نقطة Mino}}. استبدلها بخصم <amount>{amount}</amount>.',
    },
    retry: 'حاول مرة أخرى',
    updated:
        'تم تحديث السلة: {count, plural, zero {{count} منتجات} one {منتج واحد} two {منتجان} few {{count} منتجات} many {{count} منتجًا} other {{count} منتج}}، المجموع {total}',
    welcome: {
        applied: 'خصم الترحيب موجود بالفعل في سلتك.',
        available: 'يُطبَّق تلقائيًا في سلتك.',
        conditions: {
            first: 'لأول طلب لك عبر الإنترنت من Mino.',
            last: 'فقط عند الطلب عبر الإنترنت والاستلام من المطعم، ولا يُجمع مع رموز خصم أخرى.',
            minimum: 'للطلبات ابتداءً من {amount}.',
            until: 'صالح حتى {date}.',
        },
        copied: 'تم النسخ',
        copy: 'نسخ',
        discount: 'خصم',
        label: 'خصم {amount}',
        orCode: 'أو استخدم الرمز',
        order: 'اختر أطباقك',
        selected: 'تم التحديد',
        title: 'أهلًا بك في Mino',
        toCart: 'عرض سلتك',
        used: 'خصم الترحيب صالح لأول طلب لك عبر الإنترنت فقط.',
    },
};
