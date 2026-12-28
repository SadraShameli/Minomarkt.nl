import type { Translated } from '@minomarkt/shared/translated';

import type { account as source } from '~/lib/i18n/messages/nl/account';

export const account: Translated<typeof source> = {
    addresses: {
        add: 'عنوان جديد',
        back: 'العودة إلى العناوين',
        cancel: 'إلغاء',
        default: 'الافتراضي',
        defaultChanged: 'تم تحديث العنوان الافتراضي.',
        edit: 'تعديل',
        editNamed: 'تعديل العنوان: {name}',
        editTitle: 'تعديل العنوان',
        empty: 'لا توجد عناوين بعد',
        errors: {
            noNumber: 'رقم المنزل ناقص.',
            phone: 'أدخل رقم هاتف صحيحًا.',
            postcode: 'أدخل رمزًا بريديًا مثل ⁦1234 AB⁩.',
        },
        labels: {
            address_1: 'الشارع',
            address_2: 'الرقم والإضافة',
            address_name: 'الاسم (مثل: المنزل، العمل)',
            city: 'المدينة',
            company: 'الشركة',
            first_name: 'الاسم الأول',
            last_name: 'اسم العائلة',
            phone: 'الهاتف',
            postal_code: 'الرمز البريدي',
        },
        makeDefault: 'اجعله افتراضيًا',
        makeDefaultNamed: 'اجعل {name} العنوان الافتراضي',
        remove: 'حذف',
        removed: 'تم حذف العنوان.',
        removeNamed: 'حذف العنوان: {name}',
        removeQuestion: 'هل تريد حذف العنوان؟',
        save: 'حفظ العنوان',
        saveChanges: 'حفظ التغييرات',
        saved: 'تم حفظ العنوان.',
        title: 'عناويني',
        useAsDefault: 'استخدمه كعنوان افتراضي',
        why: 'احفظ عدة عناوين لإتمام الطلب بشكل أسرع.',
    },
    allergens: {
        consent:
            'نعم، احفظوا قائمة مسببات الحساسية التي أتجنبها. هذه بيانات صحية نستخدمها فقط لتنبيهك إذا احتوى طبق أو طلب على أحدها.',
        consentMissing:
            'وافق أولًا، وإلا فلا يمكننا حفظ مسببات الحساسية الخاصة بك.',
        kept: 'ستبقى مسببات الحساسية محفوظة.',
        no: 'لا، احذفوها',
        question:
            'سبق أن حدّدت ما تريد تجنّبه: {names}. ننبهك إذا احتوى طبق على أيّ منها. هذه بيانات صحية، لذا نطلب موافقتك. يمكنك سحبها في أي وقت من تفضيلاتك.',
        questionTitle: 'هل يمكننا حفظ مسببات الحساسية لديك؟',
        removed: 'تم حذف مسببات الحساسية، ولن ننبهك بعد الآن.',
        save: 'حفظ مسببات الحساسية',
        saved: 'تم حفظ مسببات الحساسية.',
        signedOut: 'لم تعد مسجل الدخول. سجل الدخول من جديد وحاول مرة أخرى.',
        text: 'اختر مسببات الحساسية التي تريد تجنبها في اقتراحاتنا وفي طلباتك.',
        title: 'الحساسية',
        withdraw: 'سحب الموافقة',
        yes: 'نعم، احفظوها',
    },
    claim: {
        add: 'أضفها إلى حسابي',
        added: '{count, plural, zero {لم تُضف أي طلبات سابقة إلى حسابك.} one {أُضيف طلب سابق واحد إلى حسابك.} two {أُضيف طلبان سابقان إلى حسابك.} few {أُضيفت {count} طلبات سابقة إلى حسابك.} many {أُضيف {count} طلبًا سابقًا إلى حسابك.} other {أُضيف {count} طلب سابق إلى حسابك.}}',
        found: 'وجدنا طلبات سابقة ببريدك الإلكتروني لم تُربط بحسابك بعد.',
        linkSent:
            'اضغط على الرابط في الرسالة للمتابعة. لم تصلك الرسالة؟ تحقق من البريد غير المرغوب فيه أو تواصل معنا.',
        morePending:
            '{count, plural, zero {ستُضاف بعد الاستلام أيضًا {count} نقطة Mino.} one {ستُضاف بعد الاستلام أيضًا نقطة Mino واحدة.} two {ستُضاف بعد الاستلام أيضًا نقطتا Mino.} few {ستُضاف بعد الاستلام أيضًا {count} نقاط Mino.} many {ستُضاف بعد الاستلام أيضًا {count} نقطة Mino.} other {ستُضاف بعد الاستلام أيضًا {count} نقطة Mino.}}',
        notConfirmed: 'أكّد بريدك الإلكتروني لإضافة طلباتك السابقة.',
        nothingLeft: 'طلباتك السابقة موجودة في حسابك بالفعل.',
        pending:
            '{count, plural, zero {ستُضاف بعد الاستلام {count} نقطة Mino.} one {ستُضاف بعد الاستلام نقطة Mino واحدة.} two {ستُضاف بعد الاستلام نقطتا Mino.} few {ستُضاف بعد الاستلام {count} نقاط Mino.} many {ستُضاف بعد الاستلام {count} نقطة Mino.} other {ستُضاف بعد الاستلام {count} نقطة Mino.}}',
        received:
            '{count, plural, zero {حصلت على {count} نقطة Mino.} one {حصلت على نقطة Mino واحدة.} two {حصلت على نقطتي Mino.} few {حصلت على {count} نقاط Mino.} many {حصلت على {count} نقطة Mino.} other {حصلت على {count} نقطة Mino.}}',
        sendLink: 'إرسال الرابط',
    },
    details: {
        currentPassword: 'كلمة المرور الحالية',
        currentPasswordHint: 'مطلوبة فقط إذا غيّرت بريدك الإلكتروني.',
        defaultAddress: {
            text: 'نملؤه لك مسبقًا عند إتمام الطلب. يمكنك أيضًا تركه فارغًا.',
            title: 'العنوان الافتراضي',
        },
        google: {
            connect: 'ربط',
            connected: 'تم ربط حساب Google.',
            connectLabel: 'ربط حساب Google',
            disconnect: 'فصل',
            disconnected: 'تم فصل حساب Google.',
            disconnectLabel: 'فصل حساب Google',
            isConnected: 'مرتبط بحسابك.',
            isNotConnected: 'غير مرتبط بحسابك بعد.',
            title: 'تسجيل الدخول عبر Google',
        },
        names: {
            displayName: 'الاسم الظاهر',
            firstName: 'الاسم الأول',
            lastName: 'اسم العائلة',
        },
        noConfirmation:
            'لم نتمكن من إرسال رسالة التأكيد، ولم يتغير بريدك الإلكتروني. حاول مرة أخرى لاحقًا.',
        password: {
            change: 'تغيير كلمة المرور',
            first: 'تعيين كلمة مرور',
            firstText:
                'ليست لديك كلمة مرور خاصة بعد. اطلب رابطًا لاختيار واحدة.',
            forgotten: 'نسيت كلمة المرور؟ أرسل رابطًا إلى بريدي',
            linkSent:
                'اضغط على الرابط في الرسالة لاختيار كلمة المرور. لم تصلك الرسالة؟ تحقق من البريد غير المرغوب فيه أو تواصل معنا.',
            linkSentBefore:
                'لقد طلبت رابطًا قبل قليل. انتظر لحظة قبل أن تطلب رابطًا جديدًا.',
            sendLink: 'إرسال الرابط',
        },
        passwordForEmail: 'أدخل كلمة المرور الحالية لتغيير بريدك الإلكتروني.',
        save: 'حفظ التغييرات',
        saved: 'تم حفظ بياناتك.',
        savedConfirmEmail:
            'تم حفظ بياناتك. اضغط على الرابط في الرسالة المرسلة إلى {email} لتأكيد بريدك الجديد. حتى ذلك الحين يبقى بريدك القديم ساريًا. لم تصلك الرسالة؟ تحقق من البريد غير المرغوب فيه أو تواصل معنا.',
        text: 'حدّث اسمك وبريدك الإلكتروني.',
        title: 'الحساب',
    },
    frame: {
        alreadySignedOut:
            'سبق أن سُجّل خروجك هنا. أنت الآن مسجّل الدخول بحساب آخر.',
        everything: 'الكل',
        kind: 'النوع',
        navigation: {
            details: 'بياناتي',
            label: 'قائمة الحساب',
            orders: 'الطلبات',
            overview: 'نظرة عامة',
            points: 'نقاط Mino',
            pointsShort: 'النقاط',
            saved: 'المفضلة',
        },
        order: 'اطلب الطعام',
        otherFilter: 'اختر فلترًا آخر.',
        otherWord: 'جرّب كلمة أخرى.',
        otherWordOrFilter: 'جرّب كلمة أخرى أو امسح الفلاتر.',
        retry: 'حاول مرة أخرى',
        signOut: 'تسجيل الخروج',
        tabs: {
            addresses: 'العناوين',
            details: 'الحساب',
            label: 'بياناتي',
            preferences: 'التفضيلات',
        },
        titles: {
            account: 'حسابي',
            details: 'بياناتي',
            order: 'تفاصيل الطلب',
            orders: 'طلباتي',
            points: 'نقاط Mino',
            saved: 'المفضلة',
        },
    },
    orderAgain: {
        text: 'نضع أطباقك في سلة الطلبات.',
        title: 'اطلب من جديد',
    },
    orders: {
        actions: {
            again: 'اطلب مجددًا',
            follow: 'تتبع الطلب',
            followShort: 'تتبع',
            look: 'عرض الطلب',
            lookShort: 'عرض',
            pay: 'ادفع الآن',
        },
        all: 'عرض كل الطلبات',
        count: '{count, plural, zero {لا طلبات} one {طلب واحد} two {طلبان} few {{count} طلبات} many {{count} طلبًا} other {{count} طلب}}',
        details: {
            collector: 'المستلم',
            lines: 'الطلب',
            note: 'ملاحظات',
            phone: 'الهاتف',
            pickup: 'بيانات الاستلام',
            receipts: 'الإيصالات',
        },
        empty: 'لا توجد طلبات بعد',
        kinds: {
            cancelled: 'ملغى',
            notPickedUp: 'لم يُستلم',
            open: 'قيد التنفيذ',
            pickedUp: 'تم الاستلام',
        },
        more: '{names} و{count} غيرها',
        noneFound: 'لم نجد أي طلبات',
        notFound: 'لم نجد الطلب',
        number: 'الطلب {number}',
        pages: 'صفحات الطلبات',
        pickupMoment: 'موعد الاستلام:',
        products:
            '{count, plural, zero {لا منتجات} one {منتج واحد} two {منتجان} few {{count} منتجات} many {{count} منتجًا} other {{count} منتج}}',
        review: {
            text: 'اكتب تقييمًا لطبقك.',
            title: 'كيف كان الطعام؟',
        },
        search: 'ابحث عن طبق أو رقم',
        text: 'اطلع على طلباتك وتابع حالتها.',
        today: 'اليوم',
    },
    overview: {
        again: 'اطلب هذا من جديد',
        greeting: 'مرحبًا، {name}',
        greetingWaiting: 'مرحبًا، <name></name>',
        missingPage: 'هذه الصفحة غير موجودة. إليك نظرة عامة على حسابك.',
        ordered: 'تاريخ الطلب: {date}',
        pickup: 'الاستلام: {day}',
        recent: 'أحدث الطلبات',
        tiles: {
            addresses: 'المحفوظة: {count}',
            details: 'الاسم والبريد وكلمة المرور',
            points: '{count, plural, zero {{count} نقطة Mino} one {نقطة Mino واحدة} two {نقطتا Mino} few {{count} نقاط Mino} many {{count} نقطة Mino} other {{count} نقطة Mino}}',
            pointsToGo:
                '{count, plural, zero {بقيت {count} نقطة لخصم ⁦{reward}⁩} one {بقيت نقطة واحدة لخصم ⁦{reward}⁩} two {بقيت نقطتان لخصم ⁦{reward}⁩} few {بقيت {count} نقاط لخصم ⁦{reward}⁩} many {بقيت {count} نقطة لخصم ⁦{reward}⁩} other {بقيت {count} نقطة لخصم ⁦{reward}⁩}}',
            pointsWorth: 'رصيد بقيمة ⁦{worth}⁩',
            preferences: 'الحساسية وموعد الاستلام',
            saved: '{count, plural, zero {لا أطباق محفوظة} one {طبق واحد محفوظ} two {طبقان محفوظان} few {{count} أطباق محفوظة} many {{count} طبقًا محفوظًا} other {{count} طبق محفوظ}}',
        },
        title: 'الحساب',
    },
    ownData: {
        cancel: 'إلغاء',
        copy: 'اطلب نسخة من بياناتك',
        copyAsked:
            'اضغط على الرابط في الرسالة لطلب نسختك. لم تصلك الرسالة؟ تحقق من البريد غير المرغوب فيه أو تواصل معنا.',
        erase: 'حذف الحساب',
        eraseAsked:
            'لن نحذف حسابك إلا إذا ضغطت على الرابط في الرسالة. لم تصلك الرسالة؟ تحقق من البريد غير المرغوب فيه أو تواصل معنا.',
        erased: 'ستُحذف عناوينك ومفضلتك ومسببات الحساسية ونقاط Mino، ولا يمكن التراجع عن ذلك.',
        eraseQuestion: 'هل تريد حذف الحساب؟',
        kept: 'نحتفظ بمبالغ طلباتك وأطباقها لمدة 7 سنوات لأغراض الضرائب، دون اسمك وبيانات الاتصال بك.',
        text: 'يمكنك الحصول على نسخة من بياناتك أو حذف حسابك. تؤكد ذلك برابط يصلك بالبريد.',
        title: 'بياناتك',
        waitsForOrder: 'ما زال لديك طلب قيد التنفيذ. سنحذف حسابك فور انتهائه.',
    },
    points: {
        count: '{count, plural, zero {لا عمليات} one {عملية واحدة} two {عمليتان} few {{count} عمليات} many {{count} عملية} other {{count} عملية}}',
        earning:
            'تجمع {count, plural, zero {{rate} نقطة} one {نقطة واحدة} two {نقطتين} few {{rate} نقاط} many {{rate} نقطة} other {{rate} نقطة}} مقابل كل ⁦{euro}⁩.',
        enough: 'لديك نقاط كافية للخصم. استبدلها عند إتمام الطلب.',
        enoughFor: 'يمكنك الآن الحصول على خصم ⁦{discount}⁩ عند إتمام الطلب.',
        expiresNext:
            '{count, plural, zero {تنتهي صلاحية {count} نقطة في {date}.} one {تنتهي صلاحية نقطة واحدة في {date}.} two {تنتهي صلاحية نقطتين في {date}.} few {تنتهي صلاحية {count} نقاط في {date}.} many {تنتهي صلاحية {count} نقطة في {date}.} other {تنتهي صلاحية {count} نقطة في {date}.}}',
        expiry: {
            inactivity:
                '{count, plural, zero {تنتهي صلاحية نقاطك بعد {count} يوم دون نقاط جديدة أو خصم.} one {تنتهي صلاحية نقاطك بعد يوم واحد دون نقاط جديدة أو خصم.} two {تنتهي صلاحية نقاطك بعد يومين دون نقاط جديدة أو خصم.} few {تنتهي صلاحية نقاطك بعد {count} أيام دون نقاط جديدة أو خصم.} many {تنتهي صلاحية نقاطك بعد {count} يومًا دون نقاط جديدة أو خصم.} other {تنتهي صلاحية نقاطك بعد {count} يوم دون نقاط جديدة أو خصم.}}',
            never: 'لا تنتهي صلاحية نقاطك.',
            rolling:
                '{count, plural, zero {تنتهي صلاحية نقاطك بعد {count} يوم من جمعها.} one {تنتهي صلاحية نقاطك بعد يوم واحد من جمعها.} two {تنتهي صلاحية نقاطك بعد يومين من جمعها.} few {تنتهي صلاحية نقاطك بعد {count} أيام من جمعها.} many {تنتهي صلاحية نقاطك بعد {count} يومًا من جمعها.} other {تنتهي صلاحية نقاطك بعد {count} يوم من جمعها.}}',
        },
        filters: {
            earned: 'المكتسبة',
            redeemed: 'المستبدلة',
        },
        history: 'سجل النقاط',
        howItWorks: 'كيف تجمع النقاط',
        kinds: {
            earned: 'مكتسبة',
            expired: 'منتهية',
            manual: 'تصحيح',
            pending: 'في الطريق',
            redeemed: 'مستبدلة',
            restored: 'أُعيدت إليك',
            reversed: 'سُحبت',
        },
        negative: 'سنخصم ذلك من نقاطك القادمة.',
        none: 'لم تجمع أي نقاط بعد.',
        noneFound: 'لم نجد أي عمليات',
        off: 'جمع نقاط Mino متوقف حاليًا.',
        pages: 'صفحات سجل النقاط',
        progress: 'تقدمك نحو خصم نقاط Mino',
        progressValue: 'النقاط: {balance} من {target}',
        reversedWithOrder:
            'إذا أُلغي طلب أو رددنا مبلغه، نلغي أيضًا النقاط التي كسبتها منه.',
        steps: {
            collect: {
                text: 'تُضاف نقاطك بعد الاستلام.',
                title: 'استلم طلبك',
            },
            earn: {
                deposit: 'لا يُحتسب تأمين العبوات.',
                title: 'اجمع النقاط مع كل طلب',
            },
            redeem: {
                minimum:
                    '{count, plural, zero {تحصل على خصم ابتداءً من {count} نقطة.} one {تحصل على خصم ابتداءً من نقطة واحدة.} two {تحصل على خصم ابتداءً من نقطتين.} few {تحصل على خصم ابتداءً من {count} نقاط.} many {تحصل على خصم ابتداءً من {count} نقطة.} other {تحصل على خصم ابتداءً من {count} نقطة.}}',
                minimumReward:
                    '{count, plural, zero {تحصل على خصم ⁦{reward}⁩ ابتداءً من {count} نقطة.} one {تحصل على خصم ⁦{reward}⁩ ابتداءً من نقطة واحدة.} two {تحصل على خصم ⁦{reward}⁩ ابتداءً من نقطتين.} few {تحصل على خصم ⁦{reward}⁩ ابتداءً من {count} نقاط.} many {تحصل على خصم ⁦{reward}⁩ ابتداءً من {count} نقطة.} other {تحصل على خصم ⁦{reward}⁩ ابتداءً من {count} نقطة.}}',
                text: 'تستبدلها عند إتمام الطلب.',
                title: 'استبدل نقاطك',
                worth: 'قيمة كل نقطة ⁦{worth}⁩.',
            },
        },
        table: {
            afterPickup: 'تُضاف بعد الاستلام',
            balance: 'الرصيد',
            date: 'التاريخ',
            order: 'الطلب',
            points: 'النقاط',
            value: 'القيمة',
            what: 'الوصف',
        },
        toGo: '{count, plural, zero {بقيت {count} نقطة لتحصل على خصم.} one {بقيت نقطة واحدة لتحصل على خصم.} two {بقيت نقطتان لتحصل على خصم.} few {بقيت {count} نقاط لتحصل على خصم.} many {بقيت {count} نقطة لتحصل على خصم.} other {بقيت {count} نقطة لتحصل على خصم.}}',
        toGoReward:
            '{count, plural, zero {بقيت {count} نقطة لتحصل على خصم ⁦{reward}⁩.} one {بقيت نقطة واحدة لتحصل على خصم ⁦{reward}⁩.} two {بقيت نقطتان لتحصل على خصم ⁦{reward}⁩.} few {بقيت {count} نقاط لتحصل على خصم ⁦{reward}⁩.} many {بقيت {count} نقطة لتحصل على خصم ⁦{reward}⁩.} other {بقيت {count} نقطة لتحصل على خصم ⁦{reward}⁩.}}',
        toGoWaiting:
            'للحصول على خصم ⁦<reward></reward>⁩، تبقّى لك من النقاط: <points></points>.',
        unit: '{count, plural, zero {نقطة} one {نقطة} two {نقطتان} few {نقاط} many {نقطة} other {نقطة}}',
        worth: 'القيمة ⁦{worth}⁩',
    },
    preferences: {
        messages: {
            newsletter: {
                text: 'عروض ترويجية وأطباق جديدة وعروض موسمية.',
                title: 'النشرة البريدية',
            },
            reminder: {
                text: 'تذكير قصير في يوم استلام طلبك.',
                title: 'تذكير بالاستلام',
            },
            reviewRequest: {
                text: 'بعد الاستلام نسألك كيف كان الطعام.',
                title: 'طلبات التقييم',
            },
            title: 'الرسائل',
        },
        pickupTime: {
            none: 'بدون تفضيل',
            text: 'عند إتمام الطلب نختار هذا الموعد إذا كان متاحًا.',
            title: 'موعد الاستلام المفضل',
        },
        save: 'حفظ التفضيلات',
        saved: 'تم حفظ التفضيلات.',
        savedNewsletterBusy:
            'تم حفظ تفضيلاتك ما عدا النشرة البريدية. لا يمكننا إرسال رسائل تأكيد أخرى اليوم. فعّل النشرة من جديد غدًا.',
        savedNewsletterFailed:
            'تم حفظ تفضيلاتك، لكن الاشتراك في النشرة البريدية لم ينجح. حاول مرة أخرى لاحقًا.',
        savedNewsletterInvited:
            'تم حفظ التفضيلات. اضغط على الرابط في الرسالة التي نرسلها إليك للاشتراك في النشرة البريدية.',
    },
    saved: {
        empty: 'قائمة المفضلة ما زالت فارغة.',
        noneFound: 'لم نجد أي أطباق',
        pages: 'صفحات المفضلة',
        search: 'ابحث في المفضلة',
        text: 'احفظ أطباقك المفضلة لتجدها وتطلبها بسرعة لاحقًا.',
    },
};
