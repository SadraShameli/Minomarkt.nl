import type { signIn as source } from '@minomarkt/emails/texts/nl/sign-in';
import type { Translated } from '@minomarkt/shared/translated';

export const signIn: Translated<typeof source> = {
    button: 'ورود',
    expiry: 'این لینک تا {period} اعتبار دارد و فقط یک بار کار می‌کند.',
    newButton: 'ساختن حساب',
    newSmallPrint:
        '{expiry} با ساختن حساب، <link>سیاست حریم خصوصی</link> را می‌پذیرید. {notAsked}',
    newText:
        'خوش آمدید! روی دکمه زیر بزنید تا حسابتان ساخته شود. بلافاصله وارد می‌شوید.',
    newTitle: 'حساب خود را بسازید',
    text: 'برای ورود به حسابتان در {shop} روی دکمه زیر بزنید.',
    textAfterOrder:
        'خوش آمدید! برای شما یک حساب ساختیم. برای ورود روی دکمه زیر بزنید.',
    title: 'لینک ورود شما',
};
