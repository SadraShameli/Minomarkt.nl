import { createContext, useContext } from 'react';

import type { ExportSnapshot } from '~/scripts/menu-book-tv/export';
import type { FileType } from '~/scripts/menu-book-tv/format';

import { MissingBoardError } from '~/scripts/menu-book-tv/errors';

import type { BoardScreen } from './BoardScreen';
import type { BoardTheme } from './BoardTheme';
import type { ScreenBoard } from './ScreenBoard';
import type { Selection } from './useSelection';

export interface BoardActions {
    readonly clear: () => void;
    readonly download: () => void;
    readonly downloadScreen: (
        screen: BoardScreen,
        types: readonly FileType[],
    ) => void;
    readonly remove: (screens: readonly BoardScreen[], name: string) => void;
    readonly repeat: (() => void) | null;
    readonly reset: () => void;
    readonly retry: () => void;
    readonly stop: () => void;
    readonly togglePrintType: (type: FileType) => void;
    readonly setTheme: (theme: BoardTheme) => void;
    readonly view: (
        screens: readonly BoardScreen[],
        first: BoardScreen,
    ) => void;
}

export interface BoardState {
    readonly actions: BoardActions;
    readonly board: ScreenBoard;
    readonly job: ExportSnapshot;
    readonly printTypes: readonly FileType[];
    readonly selection: Selection;
    readonly theme: BoardTheme;
}

export const BoardContext = createContext<BoardState | null>(null);

export function useBoard(): BoardState {
    const state = useContext(BoardContext);
    if (state === null) {
        throw new MissingBoardError();
    }

    return state;
}
