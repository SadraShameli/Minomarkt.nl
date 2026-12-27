import type { privacy as source } from '@minomarkt/emails/texts/nl/privacy';
import type { Translated } from '@minomarkt/shared/translated';

export const privacy: Translated<typeof source> = {
    confirm: {
        button: 'Anfrage bestätigen',
        copyText:
            'Du hast eine Kopie deiner Daten angefordert. Bestätige, dass du das warst.',
        eraseKept:
            'Die Beträge und Gerichte deiner Bestellungen müssen wir 7 Jahre für die Steuer aufbewahren. Deinen Namen und deine Kontaktdaten entfernen wir daraus.',
        eraseText:
            'Du möchtest deine Daten löschen lassen. Bestätige, dass du das warst.',
        subject: 'Bestätige deine Anfrage',
        title: 'Bestätige, dass du das warst',
    },
    erased: {
        kept: 'Wir bewahren nur die Beträge und Gerichte deiner Bestellungen auf, weil das Finanzamt das verlangt. Dein Name und deine Kontaktdaten stehen nicht mehr dabei.',
        text: 'Deine Daten sind gelöscht.',
        title: 'Deine Daten sind gelöscht',
    },
    ready: {
        button: 'Daten herunterladen',
        notAsked:
            'Hast du das nicht angefordert? Dann melde dich bitte bei uns.',
        text: 'Die Kopie deiner Daten ist fertig. Du kannst die Datei {period} lang herunterladen.',
        title: 'Deine Daten sind fertig',
    },
};
