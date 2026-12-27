import type { Translated } from '@minomarkt/shared/translated';

import type { menuBoard as source } from '~/lib/i18n/messages/nl/menu-board';

export const menuBoard: Translated<typeof source> = {
    add: {
        all:
            '{count, plural, =2 {Dodaj obie na paragon} one {Dodaj na paragon} few {Dodaj wszystkie ({count}) na paragon} many {Dodaj wszystkie ({count}) na paragon} other {Dodaj wszystkie ({count}) na paragon}}',
        page: 'Tylko ta strona',
        screen: 'Tylko ten ekran',
    },
    contents: {
        only: 'Tylko {names}.',
        whole: 'Jest tu całe menu.',
    },
    count: {
        both: '{screens} i {pages}',
        pages:
            '{count, plural, one {{count} strona} few {{count} strony} many {{count} stron} other {{count} strony}}',
        screens:
            '{count, plural, one {{count} ekran} few {{count} ekrany} many {{count} ekranów} other {{count} ekranu}}',
    },
    download: {
        all: 'Pobierz wszystko ({count})',
        allShort: 'Wszystko ({count})',
        busy: 'Chwileczkę, gotowe {done} z {count}',
        close: 'Zamknij',
        done: 'Pobrano {name}.',
        doneMany:
            'Pobrano {count, plural, one {{count} plik} few {{count} pliki} many {{count} plików} other {{count} pliku}}, razem w {name}.',
        failed: 'Nie wszystko się udało',
        notMade: 'Nie udało się zrobić pliku z ekranu.',
        pages:
            'Pobierz {count, plural, one {{count} stronę} few {{count} strony} many {{count} stron} other {{count} strony}}',
        retry: 'Spróbuj ponownie',
        screens:
            'Pobierz {count, plural, one {{count} ekran} few {{count} ekrany} many {{count} ekranów} other {{count} ekranu}}',
        signIn: 'Zaloguj się, aby pobrać',
        signInShort: 'Zaloguj się',
        some: 'Pobierz {count}',
        stop: 'Zatrzymaj',
        stopped: 'Zatrzymano, nic nie pobrano.',
    },
    empty: 'Teraz nie ma gotowych projektów.',
    failed: 'Nie udało się wczytać menu.',
    faults: {
        line: '{screens}: {reason}',
        offline: 'brak internetu.',
        other: 'nie udało się zrobić pliku.',
        photo: 'jedno ze zdjęć się nie wczytuje.',
        photoOf: 'zdjęcie {photo} się nie wczytuje.',
        signedOut: 'nie jesteś już na swoim koncie. Odśwież stronę.',
    },
    files: {
        both: '{first} i {last}',
        ofKind: '{count} {kind}',
    },
    groups: {
        fold: 'Do składania',
        print: 'Do druku',
        tv: 'Na telewizor',
    },
    introduction:
        'Wybierz projekt i pobierz go na telewizor albo do druku. Zawsze z aktualnymi cenami.',
    jump: 'Przejdź do',
    next: 'Dalej: {design}',
    onReceipt: 'Na paragonie',
    position: '{place} z {count}',
    previous: 'Wstecz: {design}',
    receipt: {
        again: 'To samo co ostatnio',
        clear: 'Wyczyść paragon',
        cleared: 'Paragon wyczyszczony',
        count: 'wybrano {count}',
        empty: 'pusty',
        formats: 'Drukuj jako',
        hint:
            'Jeszcze pusty. Wybierz „{button}” przy projekcie albo pobierz wszystko naraz.',
        remove: 'Usuń z paragonu: {name}',
        removed: 'Usunięto z paragonu: {name}',
        title: 'Twój paragon',
    },
    remove: {
        all: 'Usuń z paragonu',
        page: 'Usuń tę stronę',
        screen: 'Usuń ten ekran',
    },
    share: {
        pages:
            '{chosen} z {count, plural, one {{count} strony} few {{count} stron} many {{count} stron} other {{count} strony}}',
        screens:
            '{chosen} z {count, plural, one {{count} ekranu} few {{count} ekranów} many {{count} ekranów} other {{count} ekranu}}',
        wholePages:
            '{count, plural, one {{count} strona} few {wszystkie {count} strony} many {wszystkie {count} stron} other {wszystkie {count} strony}}',
        wholeScreens:
            '{count, plural, one {{count} ekran} few {wszystkie {count} ekrany} many {wszystkie {count} ekranów} other {wszystkie {count} ekranu}}',
    },
    size: '<part>{count},</part> <part>{size}</part>',
    sizes: {
        a4Folded: 'A4 składane',
        a4Portrait: 'A4 pionowo',
        a5Portrait: 'A5 pionowo',
        tv: '1920 × 1080',
    },
    theme: {
        dark: 'Ciemne',
        light: 'Jasne',
        title: 'Tło',
    },
    title: 'Menu na TV i do druku',
    view: 'Zobacz: {screen}',
    withoutScripts:
        'Ta strona potrzebuje JavaScriptu, żeby pokazać menu. Włącz go i spróbuj ponownie.',
};
