import type { account as source } from '@minomarkt/emails/texts/nl/account';
import type { Translated } from '@minomarkt/shared/translated';

export const account: Translated<typeof source> = {
    changeConfirm: {
        expiry: 'این لینک تا {period} اعتبار دارد و فقط یک بار کار می‌کند.',
        text: 'برای استفاده از این ایمیل در حسابتان در {shop} روی دکمه زیر بزنید. تا آن موقع ایمیل قبلی معتبر است.',
        title: 'ایمیل جدیدتان را تأیید کنید',
    },
    changed: {
        help: 'شما نبودید؟ پس با ما تماس بگیرید: ⁦<phone></phone>⁩ یا <email></email>.',
        text: 'ایمیل حساب شما تغییر کرد.',
        title: 'ایمیل شما تغییر کرد',
    },
    changeNotice: {
        button: 'من نبودم',
        expiry: 'با این دکمه ایمیل قبلی‌تان را برمی‌گردانید، حتی اگر تغییر کرده باشد. دکمه تا {period} اعتبار دارد و فقط یک بار کار می‌کند.',
        text: 'درخواست شده که ایمیل حساب شما در {shop} به {email} تغییر کند. شما بودید؟ پس لازم نیست کاری بکنید.',
        title: 'ایمیل شما در حال تغییر است',
    },
    confirm: {
        button: 'تأیید ایمیل',
        ignore: 'می‌توانید این ایمیل را نادیده بگیرید.',
        subject: 'ایمیلتان را برای {shop} تأیید کنید',
        text: 'وقتی تأیید کنید که {email} ایمیل شماست، سفارش‌های قبلی را به حسابتان اضافه می‌کنیم.',
        title: 'ایمیلتان را تأیید کنید',
    },
    created: {
        button: 'تعیین رمز عبور',
        link: 'مشاهده حساب من',
        subject: 'حساب شما در {shop} ساخته شد!',
        text: 'ممنون که در {shop} حساب ساختید.',
        title: 'به {shop} خوش آمدید',
    },
    linkExpiry: 'این لینک تا {period} اعتبار دارد و فقط یک بار کار می‌کند.',
    passwordChanged: {
        help: 'شما نبودید؟ پس فوراً با ما تماس بگیرید.',
        text: 'رمز عبور حساب شما در {shop} تغییر کرد.',
        title: 'رمز عبور شما تغییر کرد',
    },
    passwordReset: {
        button: 'تعیین رمز عبور جدید',
        subject: 'رمز عبور جدید برای {shop}',
        text: 'برای حساب شما در {shop} رمز عبور جدید درخواست شده است.',
        title: 'رمز عبور جدید تعیین کنید',
    },
};
