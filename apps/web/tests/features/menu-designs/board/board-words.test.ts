import { Locale } from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

import {
    type DownloadFault,
    FaultReason,
} from '~/features/menu-designs/board/board-state';
import {
    addAllText,
    countOf,
    downloadTexts,
    faultText,
    filesText,
    hintText,
    kindsText,
    oneText,
    shareText,
} from '~/features/menu-designs/board/board-words';
import {
    type BoardDesign,
    type BoardScreen,
    toBoard,
} from '~/features/menu-designs/board/screens';
import { FileType } from '~/features/menu-designs/format/screen-format';

import { boardWordsIn, DUTCH_BOARD } from '../words-in';
import { onlyDesign, printDesign, tvDesign } from './sample-board';

const TV = tvDesign('Klassiek', '', '', '');
const CARD = printDesign('Kaart', 'Voorkant', 'Achterkant');
const SHEET = printDesign('Blad', '');
const BOTH = [FileType.Pdf, FileType.Png];

function firstOf({ screens }: BoardDesign): BoardScreen {
    const [first] = screens;
    if (first === undefined) {
        throw new Error('This design has no screens');
    }

    return first;
}

describe('the words of the menu board', () => {
    it('counts screens and pages together', () => {
        expect(countOf(TV.screens, DUTCH_BOARD)).toBe('3 schermen');
        expect(countOf(SHEET.screens, DUTCH_BOARD)).toBe('1 pagina');
        expect(countOf([...TV.screens, ...CARD.screens], DUTCH_BOARD)).toBe(
            '3 schermen en 2 pagina’s',
        );
    });

    it('says what is on a design', () => {
        expect(kindsText(TV, DUTCH_BOARD)).toBe('Het hele menu staat erop.');
        expect(kindsText(onlyDesign('Tafel', ['Grill', 'Kapsalon']), DUTCH_BOARD)).toBe(
            'Alleen grill en kapsalon.',
        );
        expect(
            kindsText(
                onlyDesign('Tafel', ['Grill en spies', 'Kapsalon']),
                DUTCH_BOARD,
            ),
        ).toBe('Alleen grill, spies en kapsalon.');
    });

    it('names the buttons after the number of screens', () => {
        expect([SHEET, CARD, TV].map((design) => addAllText(design, DUTCH_BOARD))).toEqual([
            'Zet op de bon',
            'Beide op de bon',
            'Alle 3 op de bon',
        ]);
        expect(oneText(TV, false, DUTCH_BOARD)).toBe('Alleen dit scherm');
        expect(oneText(TV, true, DUTCH_BOARD)).toBe('Dit scherm eraf');
        expect(oneText(CARD, false, DUTCH_BOARD)).toBe('Alleen deze pagina');
        expect(oneText(CARD, true, DUTCH_BOARD)).toBe('Deze pagina eraf');
        expect(hintText([TV], DUTCH_BOARD)).toContain('"Alle 3 op de bon"');
        expect(hintText([], DUTCH_BOARD)).toContain('"Zet op de bon"');
    });

    it('tells how much of a design is on the receipt', () => {
        const [first] = TV.screens;

        expect(shareText({ design: TV, screens: TV.screens }, DUTCH_BOARD)).toBe(
            'alle 3 schermen',
        );
        expect(shareText(
                { design: TV, screens: first ? [first] : [] },
                DUTCH_BOARD,
            )).toBe(
            '1 van 3 schermen',
        );
        expect(shareText({ design: SHEET, screens: SHEET.screens }, DUTCH_BOARD)).toBe(
            '1 pagina',
        );
    });

    it('counts the files of each kind', () => {
        const pages = { design: CARD, screens: CARD.screens };

        expect(filesText({ design: TV, screens: TV.screens }, BOTH, DUTCH_BOARD)).toBe(
            '3 PNG',
        );
        expect(filesText(pages, [FileType.Pdf], DUTCH_BOARD)).toBe('1 PDF');
        expect(filesText(pages, [FileType.Png], DUTCH_BOARD)).toBe('2 PNG');
        expect(filesText(pages, BOTH, DUTCH_BOARD)).toBe('1 PDF en 2 PNG');
    });

    it.each([
        [[], 'Download alles (5)', 'Alles (5)'],
        [['klassiek:1'], 'Download 1 scherm', 'Download 1'],
        [['kaart:1', 'kaart:2'], 'Download 2 pagina’s', 'Download 2'],
        [['kaart:1', 'klassiek:1'], 'Download 2', 'Download 2'],
    ])('names the download of %j', (selection, long, short) => {
        expect(downloadTexts(toBoard([TV, CARD], selection), DUTCH_BOARD)).toEqual({
            long,
            short,
        });
    });

    it.each<[Omit<DownloadFault, 'screens'>, string]>([
        [
            { reason: FaultReason.SignedOut },
            'je bent niet meer ingelogd. Vernieuw de pagina.',
        ],
        [{ reason: FaultReason.Offline }, 'er is geen internet.'],
        [{ reason: FaultReason.Other }, 'het bestand kon niet worden gemaakt.'],
        [{ reason: FaultReason.Photo }, 'een foto laadt niet.'],
        [
            { photo: 'Kapsalon', reason: FaultReason.Photo },
            'de foto van Kapsalon laadt niet.',
        ],
    ])('explains the fault %j', (fault, reason) => {
        expect(faultText({ ...fault, screens: [firstOf(CARD)] }, DUTCH_BOARD)).toBe(
            `Kaart 1/2: ${reason}`,
        );
        expect(faultText({ ...fault, screens: CARD.screens }, DUTCH_BOARD)).toBe(
            `Kaart: ${reason}`,
        );
    });

    it.each([
        [Locale.German, '3 Bildschirme und 2 Seiten'],
        [Locale.Polish, '3 ekrany i 2 strony'],
        [Locale.Ukrainian, '3 екрани і 2 сторінки'],
        [Locale.Arabic, '3 شاشات وصفحتان'],
    ])('counts in the plural of %s', (locale, text) => {
        expect(
            countOf([...TV.screens, ...CARD.screens], boardWordsIn(locale)),
        ).toBe(text);
    });

    it('keeps a number and its kind of file in one order in Persian', () => {
        expect(
            filesText(
                { design: TV, screens: TV.screens },
                BOTH,
                boardWordsIn(Locale.Persian),
            ),
        ).toBe('\u20663 PNG\u2069');
    });
});
