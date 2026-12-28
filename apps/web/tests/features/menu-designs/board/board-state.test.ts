import { describe, expect, it, vi } from 'vitest';

import {
    BOARD_KEYS,
    BOARD_PARSERS,
    chosenValue,
    DownloadPhase,
    followMemory,
    forAddress,
    lastDownloaded,
    MemoryName,
    PRINT,
    progressOf,
    readMemory,
    ScreenProgress,
    THEME,
    togglePrintKind,
    withoutScreens,
    withScreens,
    writeMemory,
} from '~/features/menu-designs/board/board-state';
import { toBoard } from '~/features/menu-designs/board/screens';
import {
    FileType,
    ScreenTheme,
} from '~/features/menu-designs/format/screen-format';

import { printDesign, tvDesign } from './sample-board';

const DESIGNS = [
    printDesign('Kaart', 'Voorkant', 'Achterkant'),
    tvDesign('Klassiek', '', '', ''),
];

describe('a choice of the menu board', () => {
    it.each([
        ['donker', 'light', ScreenTheme.Dark],
        ['licht', 'dark', ScreenTheme.Light],
        [null, 'dark', ScreenTheme.Dark],
        ['blauw', 'dark', ScreenTheme.Dark],
        ['dark', 'green', ScreenTheme.Light],
        [null, null, ScreenTheme.Light],
    ])('reads %s before %s', (address, memory, theme) => {
        const inAddress =
            address === null ? null : BOARD_PARSERS.theme.parse(address);

        expect(chosenValue(inAddress, memory, THEME)).toBe(theme);
    });

    it.each([
        ['png', [FileType.Png]],
        ['png,pdf', [FileType.Pdf, FileType.Png]],
        ['png,doc', [FileType.Png]],
        ['doc', [FileType.Pdf]],
        ['', [FileType.Pdf]],
    ])('reads the kinds of print files %s', (address, kinds) => {
        expect(
            chosenValue(BOARD_PARSERS.print.parse(address), null, PRINT),
        ).toEqual(kinds);
    });

    it('stands in the address in Dutch', () => {
        expect(BOARD_PARSERS.theme.serialize(ScreenTheme.Dark)).toBe('donker');
        expect(BOARD_KEYS).toEqual({
            print: 'bestand',
            selection: 'keuze',
            theme: 'thema',
            view: 'ontwerp',
        });
    });

    it('leaves the start value out of the address', () => {
        expect(forAddress(ScreenTheme.Light, THEME)).toBeNull();
        expect(forAddress(ScreenTheme.Dark, THEME)).toBe(ScreenTheme.Dark);
        expect(forAddress([FileType.Pdf], PRINT)).toBeNull();
        expect(forAddress([FileType.Png], PRINT)).toEqual([FileType.Png]);
    });

    it('keeps at least one kind of print file', () => {
        const both = togglePrintKind([FileType.Pdf], FileType.Png);

        expect(both).toEqual([FileType.Pdf, FileType.Png]);
        expect(togglePrintKind(both, FileType.Pdf)).toEqual([FileType.Png]);
        expect(togglePrintKind([FileType.Png], FileType.Png)).toEqual([
            FileType.Png,
        ]);
    });
});

describe('the receipt of the menu board', () => {
    it('reads the screens of an address of today', () => {
        const selection = BOARD_PARSERS.selection.parse(
            'kaart:2,klassiek:1,klassiek:3',
        );
        const { chosen } = toBoard(DESIGNS, selection ?? []);

        expect(chosen.map(({ name }) => name)).toEqual([
            'Kaart 2/2 · Achterkant',
            'Klassiek 1/3',
            'Klassiek 3/3',
        ]);
    });

    it('drops a screen that is gone', () => {
        const board = toBoard(DESIGNS, ['kaart:9', 'oud:1', 'kaart:1']);

        expect([...board.chosenIds]).toEqual(['kaart:1']);
        expect(board.chosenDesigns).toHaveLength(1);
        expect(lastDownloaded('oud:1,klassiek:2', board.screens)).toEqual([
            'klassiek:2',
        ]);
        expect(lastDownloaded(null, board.screens)).toEqual([]);
    });

    it('puts screens on once and takes them off', () => {
        const selection = withScreens(['b:1'], ['a:2', 'b:1']);

        expect(selection).toEqual(['a:2', 'b:1']);
        expect(withoutScreens(selection, ['a:2'])).toEqual(['b:1']);
        expect(withoutScreens(selection, selection)).toBeNull();
        expect(withoutScreens(null, ['a:2'])).toBeNull();
    });

    it('groups the designs by what they are for', () => {
        const { groups } = toBoard(DESIGNS, []);

        expect(
            groups.map(({ designs, purpose }) => [
                purpose,
                designs.map(({ address }) => address),
            ]),
        ).toEqual([
            ['tv', ['klassiek']],
            ['print', ['kaart']],
        ]);
    });
});

describe('the progress of a line on the receipt', () => {
    const { Busy, Done, Failed, Waiting } = ScreenProgress;
    const { screens } = printDesign('Kaart', '', '');

    it.each([
        [DownloadPhase.Idle, [], null],
        [DownloadPhase.Busy, [Waiting, Waiting], Waiting],
        [DownloadPhase.Busy, [Busy, Waiting], Busy],
        [DownloadPhase.Busy, [Done, Waiting], Busy],
        [DownloadPhase.Busy, [Done, Failed], Failed],
        [DownloadPhase.Done, [Done, Done], Done],
        [DownloadPhase.Failed, [Done], Waiting],
    ])('while it is %s with %j', (phase, steps, expected) => {
        const progress = new Map(
            steps.map((step, index) => [`kaart:${index + 1}`, step]),
        );

        expect(progressOf(screens, { phase, progress })).toBe(expected);
    });
});

describe('the memory of the browser', () => {
    it('keeps a choice on the page when the browser refuses', () => {
        const warn = vi.spyOn(console, 'warn').mockReturnValue();
        const refuse = () => {
            throw new DOMException('closed');
        };
        vi.stubGlobal('window', {
            localStorage: { getItem: refuse, setItem: refuse },
        });
        const listener = vi.fn();
        const leave = followMemory(listener);

        expect(readMemory(MemoryName.Theme)).toBeNull();
        writeMemory(MemoryName.Theme, 'dark');
        writeMemory(MemoryName.Theme, 'dark');

        expect(readMemory(MemoryName.Theme)).toBe('dark');
        expect(listener).toHaveBeenCalledTimes(1);
        expect(warn).toHaveBeenCalledTimes(2);

        leave();
        vi.unstubAllGlobals();
        warn.mockRestore();
    });
});
