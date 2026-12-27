import type { signIn as source } from '@minomarkt/emails/texts/nl/sign-in';
import type { Translated } from '@minomarkt/shared/translated';

export const signIn: Translated<typeof source> = {
    button: 'Zaloguj się',
    expiry: 'Ten link jest ważny {period} i działa tylko raz.',
    newButton: 'Załóż konto',
    newSmallPrint:
        '{expiry} Zakładając konto, akceptujesz naszą <link>politykę prywatności</link>. {notAsked}',
    newText:
        'Witaj! Kliknij przycisk poniżej, aby założyć konto. Od razu będziesz po zalogowaniu.',
    newTitle: 'Załóż konto',
    text:
        'Kliknij przycisk poniżej, aby zalogować się na swoje konto w {shop}.',
    textAfterOrder:
        'Witaj! Założyliśmy Ci konto. Kliknij przycisk poniżej, aby się zalogować.',
    title: 'Twój link do logowania',
};
