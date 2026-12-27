import type { Translated } from '@minomarkt/shared/translated';

import type { menuBoard as source } from '~/lib/i18n/messages/nl/menu-board';

export const menuBoard: Translated<typeof source> = {
    add: {
        all:
            '{count, plural, =2 {Beide auf den Bon} one {Auf den Bon} other {Alle {count} auf den Bon}}',
        page: 'Nur diese Seite',
        screen: 'Nur diesen Bildschirm',
    },
    contents: {
        only: 'Nur {names}.',
        whole: 'Die ganze Speisekarte ist drauf.',
    },
    count: {
        both: '{screens} und {pages}',
        pages: '{count, plural, one {{count} Seite} other {{count} Seiten}}',
        screens:
            '{count, plural, one {{count} Bildschirm} other {{count} Bildschirme}}',
    },
    download: {
        all: 'Alles herunterladen ({count})',
        allShort: 'Alles ({count})',
        busy: 'Einen Moment, {done} von {count} fertig',
        close: 'Schließen',
        done: '{name} wurde heruntergeladen.',
        doneMany:
            '{count, plural, one {{count} Datei} other {{count} Dateien}} heruntergeladen, zusammen in {name}.',
        failed: 'Nicht alles hat geklappt',
        notMade: 'Der Bildschirminhalt konnte nicht als Datei gespeichert werden.',
        pages:
            '{count, plural, one {{count} Seite} other {{count} Seiten}} herunterladen',
        retry: 'Noch einmal versuchen',
        screens:
            '{count, plural, one {{count} Bildschirm} other {{count} Bildschirme}} herunterladen',
        signIn: 'Zum Herunterladen anmelden',
        signInShort: 'Anmelden',
        some: '{count} herunterladen',
        stop: 'Stoppen',
        stopped: 'Gestoppt, es wurde nichts heruntergeladen.',
    },
    empty: 'Zurzeit stehen keine Designs bereit.',
    failed: 'Die Speisekarte konnte nicht geladen werden.',
    faults: {
        line: '{screens}: {reason}',
        offline: 'keine Internetverbindung.',
        other: 'die Datei konnte nicht erstellt werden.',
        photo: 'ein Foto lädt nicht.',
        photoOf: 'das Foto von {photo} lädt nicht.',
        signedOut: 'du bist nicht mehr angemeldet. Lade die Seite neu.',
    },
    files: {
        both: '{first} und {last}',
        ofKind: '{count} {kind}',
    },
    groups: {
        fold: 'Zum Falten',
        print: 'Zum Drucken',
        tv: 'Für den Fernseher',
    },
    introduction:
        'Wähl ein Design und lade es für den Fernseher oder den Drucker herunter. Immer mit den aktuellen Preisen.',
    jump: 'Gehe zu',
    next: 'In {design} vorblättern',
    onReceipt: 'Auf dem Bon',
    position: '{place} von {count}',
    previous: 'In {design} zurückblättern',
    receipt: {
        again: 'Dasselbe wie beim letzten Mal',
        clear: 'Bon leeren',
        cleared: 'Bon geleert',
        count: '{count} ausgewählt',
        empty: 'leer',
        formats: 'Drucken als',
        hint:
            'Noch leer. Wähl bei einem Design „{button}“ oder lade alles auf einmal herunter.',
        remove: '{name} vom Bon nehmen',
        removed: '{name} vom Bon genommen',
        title: 'Dein Bon',
    },
    remove: {
        all: 'Vom Bon nehmen',
        page: 'Diese Seite entfernen',
        screen: 'Diesen Bildschirm entfernen',
    },
    share: {
        pages:
            '{chosen} von {count, plural, one {{count} Seite} other {{count} Seiten}}',
        screens:
            '{chosen} von {count, plural, one {{count} Bildschirm} other {{count} Bildschirmen}}',
        wholePages:
            '{count, plural, one {{count} Seite} other {alle {count} Seiten}}',
        wholeScreens:
            '{count, plural, one {{count} Bildschirm} other {alle {count} Bildschirme}}',
    },
    size: '<part>{count},</part> <part>{size}</part>',
    sizes: {
        a4Folded: 'A4 gefaltet',
        a4Portrait: 'A4 Hochformat',
        a5Portrait: 'A5 Hochformat',
        tv: '1920 × 1080',
    },
    theme: {
        dark: 'Dunkel',
        light: 'Hell',
        title: 'Hintergrund',
    },
    title: 'Speisekarte für TV und Druck',
    view: '{screen} ansehen',
    withoutScripts:
        'Für die Speisekarten braucht diese Seite JavaScript. Schalte es ein und versuch es noch einmal.',
};
