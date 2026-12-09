import { createContext, useContext } from 'react';

import { BoardTheme } from './BoardTheme';

export const BoardThemeContext = createContext<BoardTheme>(BoardTheme.Light);

export function useBoardTheme(): BoardTheme {
    return useContext(BoardThemeContext);
}
