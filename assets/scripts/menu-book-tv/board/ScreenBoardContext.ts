import { createContext, useContext } from 'react';

import { ScreenBoard } from './ScreenBoard';

export const ScreenBoardContext = createContext<ScreenBoard>(
    ScreenBoard.showingAll(),
);

export function useScreenBoard(): ScreenBoard {
    return useContext(ScreenBoardContext);
}
