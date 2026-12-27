import type { Translated } from '@minomarkt/shared/translated';

import type { account as source } from '~/lib/i18n/messages/nl/account';

export const account: Translated<typeof source> = {
    addresses: {
        add: 'آدرس جدید',
        back: 'بازگشت به آدرس‌ها',
        cancel: 'انصراف',
        default: 'پیش‌فرض',
        defaultChanged: 'آدرس پیش‌فرض به‌روز شد.',
        edit: 'ویرایش',
        editNamed: 'ویرایش آدرس: {name}',
        editTitle: 'ویرایش آدرس',
        empty: 'هنوز آدرسی ندارید',
        errors: {
            noNumber: 'پلاک وارد نشده است.',
            phone: 'یک شماره تلفن درست وارد کنید.',
            postcode: 'کد پستی را مثل ⁦1234 AB⁩ وارد کنید.',
        },
        labels: {
            address_1: 'خیابان',
            address_2: 'پلاک و واحد',
            address_name: 'نام آدرس (مثلاً خانه، محل کار)',
            city: 'شهر',
            company: 'شرکت',
            first_name: 'نام',
            last_name: 'نام خانوادگی',
            phone: 'تلفن',
            postal_code: 'کد پستی',
        },
        makeDefault: 'انتخاب به‌عنوان پیش‌فرض',
        makeDefaultNamed: 'انتخاب {name} به‌عنوان آدرس پیش‌فرض',
        remove: 'حذف',
        removed: 'آدرس حذف شد.',
        removeNamed: 'حذف آدرس: {name}',
        removeQuestion: 'آدرس حذف شود؟',
        save: 'ذخیره آدرس',
        saveChanges: 'ذخیره تغییرات',
        saved: 'آدرس ذخیره شد.',
        title: 'آدرس‌های من',
        useAsDefault: 'استفاده به‌عنوان آدرس پیش‌فرض',
        why: 'چند آدرس ذخیره کنید تا سریع‌تر سفارش دهید.',
    },
    allergens: {
        consent:
            'بله، فهرست موادی را که به آن‌ها حساسیت دارم ذخیره کنید. این اطلاعات به سلامت من مربوط است. شما فقط برای هشدار درباره غذاها و سفارش‌ها از آن استفاده می‌کنید.',
        consentMissing:
            'اول اجازه بدهید. بدون اجازه شما نمی‌توانیم فهرست موادی را که به آن‌ها حساسیت دارید ذخیره کنیم.',
        kept: 'فهرست مواد حساسیت‌زا در حسابتان می‌ماند.',
        no: 'نه، حذف کنید',
        question:
            'قبلاً گفته‌اید که می‌خواهید از این مواد پرهیز کنید: {names}. اگر غذایی حاوی این مواد باشد، به شما هشدار می‌دهیم. چون این اطلاعات به سلامت شما مربوط است، برای نگهداری آن‌ها از شما اجازه می‌خواهیم. هر وقت بخواهید می‌توانید در بخش «ترجیحات» رضایتتان را پس بگیرید.',
        questionTitle:
            'اجازه می‌دهید فهرست موادی را که به آن‌ها حساسیت دارید ذخیره کنیم؟',
        removed:
            'فهرست مواد حساسیت‌زای شما حذف شد. دیگر به شما هشدار نمی‌دهیم.',
        save: 'ذخیره مواد حساسیت‌زا',
        saved: 'فهرست مواد حساسیت‌زای شما ذخیره شد.',
        signedOut:
            'از حسابتان خارج شده‌اید. دوباره وارد شوید و یک بار دیگر امتحان کنید.',
        text: 'انتخاب کنید که در پیشنهادها و سفارش‌ها از کدام مواد حساسیت‌زا پرهیز کنیم.',
        title: 'حساسیت‌ها',
        withdraw: 'پس گرفتن اجازه',
        yes: 'بله، نگه دارید',
    },
    claim: {
        add: 'اضافه کردن به حساب من',
        added: '{count, plural, one {{count} سفارش قبلی به حساب شما اضافه شد.} other {{count} سفارش قبلی به حساب شما اضافه شد.}}',
        found: 'سفارش‌هایی با ایمیل شما پیدا کردیم که هنوز به حسابتان وصل نشده‌اند.',
        linkSent:
            'تا یک دقیقه دیگر ایمیلی با یک لینک می‌گیرید. برای ادامه روی آن بزنید.',
        morePending:
            '{count, plural, one {بعد از تحویل سفارش، {count} امتیاز Mino دیگر هم اضافه می‌شود.} other {بعد از تحویل سفارش، {count} امتیاز Mino دیگر هم اضافه می‌شود.}}',
        notConfirmed: 'برای اضافه کردن سفارش‌های قبلی، ایمیلتان را تأیید کنید.',
        nothingLeft: 'سفارش‌های قبلی شما در حسابتان هست.',
        pending:
            '{count, plural, one {بعد از تحویل سفارش، {count} امتیاز Mino اضافه می‌شود.} other {بعد از تحویل سفارش، {count} امتیاز Mino اضافه می‌شود.}}',
        received:
            '{count, plural, one {{count} امتیاز Mino گرفتید.} other {{count} امتیاز Mino گرفتید.}}',
        sendLink: 'ارسال لینک',
    },
    details: {
        currentPassword: 'رمز عبور فعلی',
        currentPasswordHint: 'فقط برای تغییر ایمیل لازم است.',
        defaultAddress: {
            text: 'موقع پرداخت از قبل پر می‌شود. می‌توانید خالی هم بگذارید.',
            title: 'آدرس پیش‌فرض',
        },
        google: {
            connect: 'اتصال',
            connected: 'حساب Google وصل شد.',
            connectLabel: 'اتصال حساب Google',
            disconnect: 'قطع اتصال',
            disconnected: 'اتصال حساب Google قطع شد.',
            disconnectLabel: 'قطع اتصال حساب Google',
            isConnected: 'به حساب شما وصل است.',
            isNotConnected: 'هنوز به حساب شما وصل نیست.',
            title: 'ورود با Google',
        },
        names: {
            displayName: 'نام نمایشی',
            firstName: 'نام',
            lastName: 'نام خانوادگی',
        },
        noConfirmation:
            'نتوانستیم ایمیل تأیید را بفرستیم. ایمیل شما تغییر نکرده است. بعداً دوباره امتحان کنید.',
        password: {
            change: 'تغییر رمز عبور',
            first: 'تعیین رمز عبور',
            firstText:
                'هنوز رمز عبور ندارید. لینکی برایتان ایمیل می‌کنیم تا یکی انتخاب کنید.',
            forgotten: 'رمز عبور را فراموش کرده‌اید؟ دریافت لینک از طریق ایمیل',
            linkSent:
                'ایمیلی با یک لینک برای انتخاب رمز عبور برایتان فرستادیم.',
            linkSentBefore:
                'همین الان یک لینک برایتان فرستادیم. قبل از درخواست لینک جدید کمی صبر کنید.',
            sendLink: 'ارسال لینک',
        },
        passwordForEmail: 'برای تغییر ایمیل، رمز عبور فعلی را وارد کنید.',
        save: 'ذخیره تغییرات',
        saved: 'اطلاعات شما ذخیره شد.',
        savedConfirmEmail:
            'اطلاعات شما ذخیره شد. برای تأیید ایمیل جدید، روی لینکی که به {email} فرستادیم بزنید. تا آن موقع ایمیل قبلی معتبر است.',
        text: 'نام و ایمیلتان را به‌روز کنید.',
        title: 'حساب کاربری',
    },
    frame: {
        alreadySignedOut:
            'پیش‌تر اینجا از حسابتان خارج شده‌اید. اکنون حساب دیگری وارد شده است.',
        everything: 'همه',
        kind: 'نوع',
        navigation: {
            details: 'اطلاعات',
            label: 'منوی حساب کاربری',
            orders: 'سفارش‌ها',
            overview: 'خلاصه',
            points: 'امتیاز Mino',
            pointsShort: 'امتیاز',
            saved: 'علاقه‌مندی‌ها',
        },
        order: 'سفارش غذا',
        otherFilter: 'یک فیلتر دیگر انتخاب کنید.',
        otherWord: 'یک کلمه دیگر امتحان کنید.',
        otherWordOrFilter: 'یک کلمه دیگر امتحان کنید یا فیلترها را پاک کنید.',
        retry: 'دوباره امتحان کنید',
        signOut: 'خروج',
        tabs: {
            addresses: 'آدرس‌ها',
            details: 'حساب',
            label: 'اطلاعات من',
            preferences: 'ترجیحات',
        },
        titles: {
            account: 'حساب من',
            details: 'اطلاعات من',
            order: 'جزئیات سفارش',
            orders: 'سفارش‌های من',
            points: 'امتیاز Mino',
            saved: 'علاقه‌مندی‌ها',
        },
    },
    orderAgain: {
        text: 'غذاهایتان را در سبد خرید می‌گذاریم.',
        title: 'سفارش دوباره',
    },
    orders: {
        actions: {
            again: 'سفارش دوباره',
            follow: 'پیگیری سفارش',
            followShort: 'پیگیری',
            look: 'مشاهده سفارش',
            lookShort: 'مشاهده',
            pay: 'پرداخت',
        },
        all: 'مشاهده همه سفارش‌ها',
        count: '{count, plural, one {{count} سفارش} other {{count} سفارش}}',
        details: {
            collector: 'تحویل‌گیرنده',
            lines: 'سفارش',
            note: 'توضیحات',
            phone: 'تلفن',
            pickup: 'اطلاعات تحویل',
            receipts: 'رسیدها',
        },
        empty: 'هنوز سفارشی ندارید',
        kinds: {
            cancelled: 'لغوشده',
            notPickedUp: 'تحویل گرفته نشد',
            open: 'در جریان',
            pickedUp: 'تحویل گرفته شد',
        },
        more: '{names} و {count} مورد دیگر',
        noneFound: 'سفارشی پیدا نشد',
        notFound: 'این سفارش پیدا نشد',
        number: 'سفارش {number}',
        pages: 'صفحه‌های سفارش‌ها',
        pickupMoment: 'زمان تحویل:',
        products: '{count, plural, one {{count} محصول} other {{count} محصول}}',
        review: {
            text: 'نظرتان را درباره غذا بنویسید.',
            title: 'غذا چطور بود؟',
        },
        search: 'جست‌وجوی غذا یا شماره',
        text: 'سفارش‌هایتان را ببینید و وضعیتشان را پیگیری کنید.',
        today: 'امروز',
    },
    overview: {
        again: 'دوباره همین را سفارش دهید',
        greeting: 'سلام، {name}',
        greetingWaiting: 'سلام، <name></name>',
        missingPage: 'این صفحه وجود ندارد. این هم خلاصه حساب شما.',
        ordered: 'تاریخ سفارش: {date}',
        pickup: 'تحویل: {day}',
        recent: 'سفارش‌های اخیر',
        tiles: {
            addresses: '{count} ذخیره‌شده',
            details: 'نام، ایمیل و رمز عبور',
            points: '{count, plural, one {{count} امتیاز Mino} other {{count} امتیاز Mino}}',
            pointsToGo:
                '{count, plural, one {{count} امتیاز تا ⁦{reward}⁩ تخفیف} other {{count} امتیاز تا ⁦{reward}⁩ تخفیف}}',
            pointsWorth: '⁦{worth}⁩ قابل استفاده',
            preferences: 'حساسیت‌ها و زمان تحویل',
            saved: '{count, plural, one {{count} غذای ذخیره‌شده} other {{count} غذای ذخیره‌شده}}',
        },
        title: 'حساب کاربری',
    },
    ownData: {
        cancel: 'انصراف',
        copy: 'درخواست نسخه‌ای از اطلاعات شما',
        copyAsked:
            'ایمیلی با یک لینک می‌گیرید. برای درخواست نسخه روی آن بزنید.',
        erase: 'حذف حساب',
        eraseAsked:
            'ایمیلی با یک لینک می‌گیرید. فقط وقتی روی آن بزنید حساب شما را حذف می‌کنیم.',
        erased: 'آدرس‌ها، علاقه‌مندی‌ها، مواد حساسیت‌زا و امتیازهای Mino شما پاک می‌شود. این کار برگشت‌پذیر نیست.',
        eraseQuestion: 'حساب حذف شود؟',
        kept: 'مبلغ و غذاهای سفارش‌هایتان را به خاطر مالیات 7 سال نگه می‌داریم، بدون نام و اطلاعات تماس شما.',
        text: 'می‌توانید نسخه‌ای از اطلاعاتتان را بگیرید یا حسابتان را حذف کنید. این کار را با لینکی که ایمیل می‌کنیم تأیید می‌کنید.',
        title: 'اطلاعات شما',
        waitsForOrder:
            'هنوز یک سفارش در جریان دارید. بعد از پایان آن، حساب شما را حذف می‌کنیم.',
    },
    points: {
        count: '{count, plural, one {{count} مورد} other {{count} مورد}}',
        earning:
            'برای هر ⁦{euro}⁩، {rate} {count, plural, one {امتیاز} other {امتیاز}} می‌گیرید.',
        enough: 'امتیاز کافی برای تخفیف دارید. موقع پرداخت از آن استفاده کنید.',
        enoughFor: 'الان می‌توانید موقع پرداخت ⁦{discount}⁩ تخفیف بگیرید.',
        expiresNext:
            '{count, plural, one {{count} امتیاز در {date} منقضی می‌شود.} other {{count} امتیاز در {date} منقضی می‌شود.}}',
        expiry: {
            inactivity:
                '{count, plural, one {اگر {count} روز امتیاز یا تخفیف جدیدی نداشته باشید، امتیازهایتان منقضی می‌شود.} other {اگر {count} روز امتیاز یا تخفیف جدیدی نداشته باشید، امتیازهایتان منقضی می‌شود.}}',
            never: 'امتیازهای شما منقضی نمی‌شوند.',
            rolling:
                '{count, plural, one {امتیازها {count} روز بعد از دریافتشان منقضی می‌شوند.} other {امتیازها {count} روز بعد از دریافتشان منقضی می‌شوند.}}',
        },
        filters: {
            earned: 'کسب‌شده',
            redeemed: 'استفاده‌شده',
        },
        history: 'تاریخچه امتیازها',
        howItWorks: 'چطور امتیاز بگیرید',
        kinds: {
            earned: 'کسب‌شده',
            expired: 'منقضی‌شده',
            manual: 'اصلاح',
            pending: 'در راه',
            redeemed: 'استفاده‌شده',
            restored: 'برگشت داده شد',
            reversed: 'پس گرفته شد',
        },
        negative: 'این را از امتیازهای بعدی شما کم می‌کنیم.',
        none: 'هنوز امتیازی نگرفته‌اید.',
        noneFound: 'موردی پیدا نشد',
        off: 'در حال حاضر امکان گرفتن امتیاز Mino نیست.',
        pages: 'صفحه‌های تاریخچه امتیازها',
        progress: 'امتیازهای جمع‌شده برای تخفیف Mino',
        progressValue: '{balance} از {target} امتیاز',
        reversedWithOrder:
            'اگر سفارشی لغو شود یا مبلغ آن را پس بدهیم، امتیازهایی را که بابت آن گرفته‌اید از حسابتان کم می‌کنیم.',
        steps: {
            collect: {
                text: 'امتیازهای شما بعد از تحویل اضافه می‌شود.',
                title: 'سفارشتان را تحویل بگیرید',
            },
            earn: {
                deposit: 'ودیعه ظرف حساب نمی‌شود.',
                title: 'با هر سفارش امتیاز بگیرید',
            },
            redeem: {
                minimum:
                    '{count, plural, one {از {count} امتیاز به بعد تخفیف می‌گیرید.} other {از {count} امتیاز به بعد تخفیف می‌گیرید.}}',
                minimumReward:
                    '{count, plural, one {از {count} امتیاز به بعد ⁦{reward}⁩ تخفیف می‌گیرید.} other {از {count} امتیاز به بعد ⁦{reward}⁩ تخفیف می‌گیرید.}}',
                text: 'موقع پرداخت از آن‌ها استفاده می‌کنید.',
                title: 'از امتیازها استفاده کنید',
                worth: 'هر امتیاز ⁦{worth}⁩ ارزش دارد.',
            },
        },
        table: {
            afterPickup: 'بعد از تحویل اضافه می‌شود',
            balance: 'موجودی',
            date: 'تاریخ',
            order: 'سفارش',
            points: 'امتیاز',
            value: 'ارزش',
            what: 'شرح',
        },
        toGo: '{count, plural, one {{count} امتیاز تا تخفیف مانده است.} other {{count} امتیاز تا تخفیف مانده است.}}',
        toGoReward:
            '{count, plural, one {{count} امتیاز تا ⁦{reward}⁩ تخفیف مانده است.} other {{count} امتیاز تا ⁦{reward}⁩ تخفیف مانده است.}}',
        toGoWaiting:
            '<points></points> امتیاز تا ⁦<reward></reward>⁩ تخفیف مانده است.',
        unit: '{count, plural, one {امتیاز} other {امتیاز}}',
        worth: 'ارزش: ⁦{worth}⁩',
    },
    preferences: {
        messages: {
            newsletter: {
                text: 'تخفیف‌ها، غذاهای جدید و پیشنهادهای فصل.',
                title: 'خبرنامه',
            },
            reminder: {
                text: 'یک یادآوری کوتاه در روز تحویل سفارش.',
                title: 'یادآوری تحویل',
            },
            reviewRequest: {
                text: 'بعد از تحویل می‌پرسیم غذا چطور بود.',
                title: 'درخواست نظر',
            },
            title: 'پیام‌ها',
        },
        pickupTime: {
            none: 'فرقی ندارد',
            text: 'موقع پرداخت، اگر این زمان خالی باشد، آن را برایتان انتخاب می‌کنیم.',
            title: 'زمان تحویل دلخواه',
        },
        save: 'ذخیره ترجیحات',
        saved: 'ترجیحات ذخیره شد.',
        savedNewsletterBusy:
            'ترجیحات شما ذخیره شد، به جز خبرنامه. امروز دیگر نمی‌توانیم ایمیل تأیید بفرستیم. فردا خبرنامه را دوباره فعال کنید.',
        savedNewsletterFailed:
            'ترجیحات شما ذخیره شد، اما ثبت‌نام در خبرنامه انجام نشد. بعداً دوباره امتحان کنید.',
        savedNewsletterInvited:
            'ترجیحات ذخیره شد. برای ثبت‌نام در خبرنامه، روی لینک ایمیلی که می‌فرستیم بزنید.',
    },
    saved: {
        empty: 'فهرست علاقه‌مندی‌های شما هنوز خالی است.',
        noneFound: 'غذایی پیدا نشد',
        pages: 'صفحه‌های علاقه‌مندی‌ها',
        search: 'جست‌وجو در علاقه‌مندی‌ها',
        text: 'غذاهای مورد علاقه‌تان را ذخیره کنید تا دفعه بعد زود پیدایشان کنید و سفارش دهید.',
    },
};
