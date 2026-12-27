import type { signIn as source } from '@minomarkt/emails/texts/nl/sign-in';
import type { Translated } from '@minomarkt/shared/translated';

export const signIn: Translated<typeof source> = {
    button: 'Anmelden',
    expiry: 'Dieser Link ist {period} gültig und funktioniert einmal.',
    newButton: 'Konto erstellen',
    newSmallPrint:
        '{expiry} Mit der Erstellung deines Kontos stimmst du unserer <link>Datenschutzerklärung</link> zu. {notAsked}',
    newText:
        'Willkommen! Klick auf den Button unten, um dein Konto zu erstellen. Du bist dann gleich angemeldet.',
    newTitle: 'Erstell dein Konto',
    text: 'Klick auf den Button unten, um dich bei {shop} anzumelden.',
    textAfterOrder:
        'Willkommen! Wir haben ein Konto für dich erstellt. Klick auf den Button unten, um dich anzumelden.',
    title: 'Dein Anmeldelink',
};
