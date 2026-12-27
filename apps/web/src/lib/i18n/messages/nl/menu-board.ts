export const menuBoard = {
    add: {
        all: '{count, plural, =2 {Beide op de bon} one {Zet op de bon} other {Alle {count} op de bon}}',
        page: 'Alleen deze pagina',
        screen: 'Alleen dit scherm',
    },
    contents: {
        only: 'Alleen {names}.',
        whole: 'Het hele menu staat erop.',
    },
    count: {
        both: '{screens} en {pages}',
        pages: '{count, plural, one {{count} pagina} other {{count} pagina’s}}',
        screens:
            '{count, plural, one {{count} scherm} other {{count} schermen}}',
    },
    download: {
        all: 'Download alles ({count})',
        allShort: 'Alles ({count})',
        busy: 'Even geduld, {done} van {count} klaar',
        close: 'Sluiten',
        done: '{name} is gedownload.',
        doneMany:
            '{count, plural, one {{count} bestand} other {{count} bestanden}} gedownload, samen in {name}.',
        failed: 'Niet alles is gelukt',
        notMade: 'Het scherm kon niet als bestand worden gemaakt.',
        pages: 'Download {count, plural, one {{count} pagina} other {{count} pagina’s}}',
        retry: 'Opnieuw proberen',
        screens:
            'Download {count, plural, one {{count} scherm} other {{count} schermen}}',
        signIn: 'Inloggen om te downloaden',
        signInShort: 'Inloggen',
        some: 'Download {count}',
        stop: 'Stoppen',
        stopped: 'Gestopt, er is niets gedownload.',
    },
    empty: 'Er staan nu geen ontwerpen klaar.',
    failed: 'Het menu kon niet worden geladen.',
    faults: {
        line: '{screens}: {reason}',
        offline: 'er is geen internet.',
        other: 'het bestand kon niet worden gemaakt.',
        photo: 'een foto laadt niet.',
        photoOf: 'de foto van {photo} laadt niet.',
        signedOut: 'je bent niet meer ingelogd. Vernieuw de pagina.',
    },
    files: {
        both: '{first} en {last}',
        ofKind: '{count} {kind}',
    },
    groups: {
        fold: 'Om te vouwen',
        print: 'Om te printen',
        tv: 'Voor de tv',
    },
    introduction:
        'Kies een ontwerp en download het voor de tv of de printer. Altijd met de prijzen van nu.',
    jump: 'Ga naar',
    next: 'Volgende van {design}',
    onReceipt: 'Op de bon',
    position: '{place} van {count}',
    previous: 'Vorige van {design}',
    receipt: {
        again: 'Zelfde als vorige keer',
        clear: 'Bon leegmaken',
        cleared: 'Bon leeggemaakt',
        count: '{count} gekozen',
        empty: 'leeg',
        formats: 'Printen als',
        hint: 'Nog leeg. Kies "{button}" bij een ontwerp, of download alles in één keer.',
        remove: '{name} van de bon halen',
        removed: '{name} van de bon gehaald',
        title: 'Jouw bon',
    },
    remove: {
        all: 'Haal van de bon',
        page: 'Deze pagina eraf',
        screen: 'Dit scherm eraf',
    },
    share: {
        pages: '{chosen} van {count, plural, one {{count} pagina} other {{count} pagina’s}}',
        screens:
            '{chosen} van {count, plural, one {{count} scherm} other {{count} schermen}}',
        wholePages:
            '{count, plural, one {{count} pagina} other {alle {count} pagina’s}}',
        wholeScreens:
            '{count, plural, one {{count} scherm} other {alle {count} schermen}}',
    },
    size: '<part>{count},</part> <part>{size}</part>',
    sizes: {
        a4Folded: 'A4 gevouwen',
        a4Portrait: 'A4 staand',
        a5Portrait: 'A5 staand',
        tv: '1920 × 1080',
    },
    theme: {
        dark: 'Donker',
        light: 'Licht',
        title: 'Achtergrond',
    },
    title: 'Menu TV',
    view: 'Bekijk {screen}',
    withoutScripts:
        'Voor de menukaarten heeft deze pagina JavaScript nodig. Zet het aan en probeer het opnieuw.',
};
