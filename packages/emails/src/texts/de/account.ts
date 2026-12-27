import type { account as source } from '@minomarkt/emails/texts/nl/account';
import type { Translated } from '@minomarkt/shared/translated';

export const account: Translated<typeof source> = {
    changeConfirm: {
        expiry: 'Dieser Link ist {period} gültig und funktioniert einmal.',
        text: 'Klick auf den Button unten, um diese E-Mail-Adresse für dein Konto bei {shop} zu nutzen. Mach das auf dem Gerät, auf dem du angemeldet bist. Bis dahin gilt noch deine alte Adresse.',
        title: 'Bestätige deine neue E-Mail-Adresse',
    },
    changed: {
        help: 'Warst du das nicht? Dann melde dich bei uns unter <phone></phone> oder <email></email>.',
        text: 'Die E-Mail-Adresse deines Kontos wurde geändert.',
        title: 'Deine E-Mail-Adresse wurde geändert',
    },
    changeNotice: {
        button: 'Das war ich nicht',
        expiry: 'Mit diesem Button stellst du deine alte E-Mail-Adresse wieder her, auch wenn sie schon geändert wurde. Der Button ist {period} gültig und funktioniert einmal.',
        text: 'Jemand möchte die E-Mail-Adresse deines Kontos bei {shop} in {email} ändern. Warst du das? Dann musst du nichts tun.',
        title: 'Deine E-Mail-Adresse wird geändert',
    },
    confirm: {
        button: 'E-Mail-Adresse bestätigen',
        ignore: 'Du kannst diese E-Mail ignorieren.',
        subject: 'Bestätige deine E-Mail-Adresse für {shop}',
        text: 'Sobald du bestätigst, dass {email} deine E-Mail-Adresse ist, fügen wir frühere Bestellungen deinem Konto hinzu.',
        title: 'Bestätige deine E-Mail-Adresse',
    },
    created: {
        button: 'Passwort festlegen',
        link: 'Mein Konto ansehen',
        subject: 'Dein Konto bei {shop} ist erstellt!',
        text: 'Danke, dass du ein Konto bei {shop} erstellt hast.',
        title: 'Willkommen bei {shop}',
    },
    linkExpiry: 'Dieser Link ist {period} gültig und funktioniert einmal.',
    passwordChanged: {
        help: 'Warst du das nicht? Dann melde dich bitte sofort bei uns.',
        text: 'Das Passwort deines Kontos bei {shop} wurde geändert.',
        title: 'Dein Passwort wurde geändert',
    },
    passwordReset: {
        button: 'Neues Passwort festlegen',
        subject: 'Neues Passwort für {shop}',
        text: 'Jemand hat ein neues Passwort für dein Konto bei {shop} angefordert.',
        title: 'Leg ein neues Passwort fest',
    },
};
