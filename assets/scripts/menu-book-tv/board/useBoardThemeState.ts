import { BoardTheme } from './BoardTheme';
import { type QueryBinding, useBoardState } from './useBoardState';

const THEME_KEY = 'mino-tv-theme-choice';

const THEME_QUERY: QueryBinding<BoardTheme> = {
    param: 'theme',
    encode: (theme) => theme,
    decode: (raw) =>
        Object.values(BoardTheme).find((theme) => theme === raw) ?? null,
};

export function useBoardThemeState(): [
    BoardTheme,
    (theme: BoardTheme) => void,
] {
    return useBoardState<BoardTheme>(BoardTheme.Light, THEME_QUERY, THEME_KEY);
}
