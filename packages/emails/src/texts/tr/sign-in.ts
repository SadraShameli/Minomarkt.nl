import type { signIn as source } from '@minomarkt/emails/texts/nl/sign-in';
import type { Translated } from '@minomarkt/shared/translated';

export const signIn: Translated<typeof source> = {
    button: 'Giriş yap',
    expiry: 'Bu bağlantı {period} geçerlidir ve bir kez çalışır.',
    newButton: 'Hesap oluştur',
    newSmallPrint:
        '{expiry} Hesap oluşturarak <link>gizlilik politikamızı</link> kabul edersin. {notAsked}',
    newText:
        'Hoş geldin! Hesabını oluşturmak için aşağıdaki düğmeye tıkla. Hemen giriş yapmış olacaksın.',
    newTitle: 'Hesabını oluştur',
    text: '{shop} hesabına giriş yapmak için aşağıdaki düğmeye tıkla.',
    textAfterOrder:
        'Hoş geldin! Senin için bir hesap oluşturduk. Giriş yapmak için aşağıdaki düğmeye tıkla.',
    title: 'Giriş bağlantın',
};
