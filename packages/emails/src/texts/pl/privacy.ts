import type { privacy as source } from '@minomarkt/emails/texts/nl/privacy';
import type { Translated } from '@minomarkt/shared/translated';

export const privacy: Translated<typeof source> = {
    confirm: {
        button: 'Potwierdź prośbę',
        copyText: 'Poproszono o kopię Twoich danych. Potwierdź, że to Ty.',
        eraseKept:
            'Kwoty i dania z zamówień musimy przechowywać przez 7 lat do celów podatkowych. Usuwamy z nich Twoje imię, nazwisko i dane kontaktowe.',
        eraseText: 'Poproszono o usunięcie Twoich danych. Potwierdź, że to Ty.',
        subject: 'Potwierdź swoją prośbę',
        title: 'Potwierdź, że to Ty',
    },
    erased: {
        kept: 'Przechowujemy tylko kwoty i dania z zamówień, bo wymaga tego urząd skarbowy. Nie ma przy nich już Twojego imienia, nazwiska ani danych kontaktowych.',
        text: 'Twoje dane zostały usunięte.',
        title: 'Twoje dane zostały usunięte',
    },
    ready: {
        button: 'Pobierz dane',
        notAsked: 'To nie Twoja prośba? Skontaktuj się z nami.',
        text: 'Kopia Twoich danych jest gotowa. Plik możesz pobierać przez {period}.',
        title: 'Twoje dane są gotowe',
    },
};
