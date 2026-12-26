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
    groupName,
    hintText,
    kindsText,
    oneText,
    shareText,
    sizeParts,
} from '~/features/menu-designs/board/board-words';
import {
    type BoardDesign,
    type BoardScreen,
    toBoard,
} from '~/features/menu-designs/board/screens';
import { FileType } from '~/features/menu-designs/format/file-type';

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
        expect(countOf(TV.screens)).toBe('3 schermen');
        expect(countOf(SHEET.screens)).toBe('1 pagina');
        expect(countOf([...TV.screens, ...CARD.screens])).toBe(
            "3 schermen en 2 pagina's",
        );
        expect(countOf([])).toBe('');
        expect(sizeParts(CARD)).toEqual(["2 pagina's,", 'A4 staand']);
    });

    it('names the groups', () => {
        expect([TV, CARD].map(({ purpose }) => groupName(purpose))).toEqual([
            'Voor de tv',
            'Om te printen',
        ]);
    });

    it('says what is on a design', () => {
        expect(kindsText(TV)).toBe('Het hele menu staat erop.');
        expect(kindsText(onlyDesign('Tafel', ['Grill', 'Kapsalon']))).toBe(
            'Alleen grill en kapsalon.',
        );
        expect(
            kindsText(onlyDesign('Tafel', ['Grill en spies', 'Kapsalon'])),
        ).toBe('Alleen grill, spies en kapsalon.');
    });

    it('names the buttons after the number of screens', () => {
        expect([SHEET, CARD, TV].map(addAllText)).toEqual([
            'Zet op de bon',
            'Beide op de bon',
            'Alle 3 op de bon',
        ]);
        expect(oneText(TV, false)).toBe('Alleen dit scherm');
        expect(oneText(TV, true)).toBe('Dit scherm eraf');
        expect(oneText(CARD, false)).toBe('Alleen deze pagina');
        expect(oneText(CARD, true)).toBe('Deze pagina eraf');
        expect(hintText([TV])).toContain('"Alle 3 op de bon"');
        expect(hintText([])).toContain('"Zet op de bon"');
    });

    it('tells how much of a design is on the receipt', () => {
        const [first] = TV.screens;

        expect(shareText({ design: TV, screens: TV.screens })).toBe(
            'alle 3 schermen',
        );
        expect(
            shareText({ design: TV, screens: first ? [first] : [] }),
        ).toBe('1 van 3 schermen');
        expect(shareText({ design: SHEET, screens: SHEET.screens })).toBe(
            '1 pagina',
        );
    });

    it('counts the files of each kind', () => {
        const pages = { design: CARD, screens: CARD.screens };

        expect(filesText({ design: TV, screens: TV.screens }, BOTH)).toBe(
            '3 PNG',
        );
        expect(filesText(pages, [FileType.Pdf])).toBe('1 PDF');
        expect(filesText(pages, [FileType.Png])).toBe('2 PNG');
        expect(filesText(pages, BOTH)).toBe('1 PDF en 2 PNG');
    });

    it.each([
        [[], 'Download alles (5)', 'Alles (5)'],
        [['klassiek:1'], 'Download 1 scherm', 'Download 1'],
        [['kaart:1', 'kaart:2'], "Download 2 pagina's", 'Download 2'],
        [['kaart:1', 'klassiek:1'], 'Download 2', 'Download 2'],
    ])('names the download of %j', (selection, long, short) => {
        expect(downloadTexts(toBoard([TV, CARD], selection))).toEqual({
            long,
            short,
        });
    });

    it.each<[Omit<DownloadFault, 'screens'>, string]>([
        [
            { reason: FaultReason.Limit },
            'je hebt in korte tijd veel bestanden gemaakt. Probeer het later opnieuw.',
        ],
        [{ reason: FaultReason.Offline }, 'er is geen internet.'],
        [
            { reason: FaultReason.Other },
            'het bestand kon niet worden gemaakt.',
        ],
        [{ reason: FaultReason.Photo }, 'een foto laadt niet.'],
        [
            { photo: 'Kapsalon', reason: FaultReason.Photo },
            'de foto van Kapsalon laadt niet.',
        ],
    ])('explains the fault %j', (fault, reason) => {
        expect(faultText({ ...fault, screens: [firstOf(CARD)] })).toBe(
            `Kaart 1/2: ${reason}`,
        );
        expect(faultText({ ...fault, screens: CARD.screens })).toBe(
            `Kaart: ${reason}`,
        );
    });
});
