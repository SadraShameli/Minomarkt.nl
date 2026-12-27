import type { stock as source } from '@minomarkt/emails/texts/nl/stock';
import type { Translated } from '@minomarkt/shared/translated';

export const stock: Translated<typeof source> = {
    back: {
        button: 'Gericht ansehen',
        subject: 'Wieder bestellbar: {dish}',
        text: 'Gute Nachricht: Du kannst dieses Gericht wieder bestellen.',
        title: 'Wieder bestellbar',
    },
    confirm: {
        button: 'Bestätigen',
        expiry: 'Dieser Link ist noch {period} gültig.',
        subject: 'Bestätige deine Benachrichtigung: {dish}',
        text: 'Möchtest du Bescheid bekommen, wenn es dieses Gericht wieder gibt? Dann bestätige deine E-Mail-Adresse.',
        title: 'Bestätige deine Benachrichtigung',
        why: 'Du bekommst diese E-Mail, weil jemand mit dieser Adresse eine Benachrichtigung angefordert hat. Warst du das nicht? Melde dich bei uns, wenn du weiter solche E-Mails bekommst.',
    },
    confirmed: {
        subject: 'Wir sagen dir Bescheid: {dish}',
        text: 'Wir schreiben dir, sobald du dieses Gericht wieder bestellen kannst.',
        title: 'Wir sagen dir Bescheid',
    },
    stop: 'Du bekommst diese E-Mail, weil du mit dieser Adresse eine Benachrichtigung angefordert hast. Möchtest du das nicht? <link>Abmelden</link>',
};
