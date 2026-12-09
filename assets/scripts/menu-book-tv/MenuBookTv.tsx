import clsx from 'clsx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import {
    BoardMode,
    BoardTheme,
    BoardThemeContext,
    ScreenBoard,
    ScreenBoardContext,
    type QueryBinding,
    type ScreenPreview,
    ScreenPreviewContext,
    ScreenPreviewDialog,
    useBoardState,
} from '~/scripts/menu-book-tv/board';
import { ScreenCapture, ScreenExport } from '~/scripts/menu-book-tv/export';
import {
    LabelsContext,
    MenuIndex,
    MenuLabel,
} from '~/scripts/menu-book-tv/menu';
import { crossfade } from '~/scripts/ui/crossfade';

import type { MenuPayload } from './types';

import { DesignBoard } from './DesignBoard';

const VIEW_KEY = 'mino-tv-view';
const SELECTION_KEY = 'mino-tv-selection';
const THEME_KEY = 'mino-tv-theme';
const VIEW_PARAM = 'view';
const SELECTION_PARAM = 'selection';
const THEME_PARAM = 'theme';

const THEME_LABELS: Record<BoardTheme, MenuLabel> = {
    [BoardTheme.Light]: MenuLabel.BoardThemeLight,
    [BoardTheme.Dark]: MenuLabel.BoardThemeDark,
};

function parseSelection(raw: unknown): ReadonlySet<string> | null {
    return Array.isArray(raw) &&
        raw.every((entry): entry is string => typeof entry === 'string')
        ? new Set(raw)
        : null;
}

function serializeView(view: string): string {
    return view;
}

function parseTheme(raw: unknown): BoardTheme | null {
    return Object.values(BoardTheme).find((theme) => theme === raw) ?? null;
}

function serializeTheme(theme: BoardTheme): string {
    return theme;
}

function serializeSelection(selection: ReadonlySet<string>): string[] {
    return Array.from(selection);
}

const EMPTY_SELECTION: ReadonlySet<string> = new Set();

const SELECTION_QUERY: QueryBinding<ReadonlySet<string>> = {
    param: SELECTION_PARAM,
    encode: (selection) => serializeSelection(selection).sort().join(','),
    decode: (raw) => new Set(raw.split(',').filter(Boolean)),
};

const THEME_QUERY: QueryBinding<BoardTheme> = {
    param: THEME_PARAM,
    encode: serializeTheme,
    decode: parseTheme,
};

export function MenuBookTv({ payload }: { payload: MenuPayload }) {
    const menu = useMemo(() => new MenuIndex(payload), [payload]);
    const parseView = useCallback(
        (raw: unknown): string | null =>
            typeof raw === 'string' &&
            [
                BoardMode.All,
                BoardMode.Selection,
                ...menu.designs.map((design) => design.key),
            ].includes(raw)
                ? raw
                : null,
        [menu],
    );
    const rootRef = useRef<HTMLDivElement>(null);
    const screenExport = useMemo(() => new ScreenExport(menu.labels), [menu]);
    const [preview, setPreview] = useState<ScreenPreview | null>(null);
    const previewRequest = useRef(0);
    const previewUrl = preview?.url ?? null;

    useEffect(
        () => () => {
            if (previewUrl !== null) {
                URL.revokeObjectURL(previewUrl);
            }
        },
        [previewUrl],
    );

    const showPreview = useCallback(
        (capture: ScreenCapture, title: string) => {
            const request = ++previewRequest.current;
            const fileType = capture.format.fileType;
            setPreview({ fileType, title, url: null });
            void screenExport.preview(capture).then((url) => {
                if (request !== previewRequest.current) {
                    if (url !== null) {
                        URL.revokeObjectURL(url);
                    }
                    return;
                }
                setPreview(url === null ? null : { fileType, title, url });
            });
        },
        [screenExport],
    );

    const closePreview = useCallback(() => {
        previewRequest.current++;
        setPreview(null);
    }, []);
    const viewQuery = useMemo(
        () => ({
            param: VIEW_PARAM,
            encode: serializeView,
            decode: parseView,
        }),
        [parseView],
    );
    const [view, setView] = useBoardState<string>(
        VIEW_KEY,
        BoardMode.All,
        parseView,
        serializeView,
        viewQuery,
    );
    const [selection, setSelection] = useBoardState<ReadonlySet<string>>(
        SELECTION_KEY,
        EMPTY_SELECTION,
        parseSelection,
        serializeSelection,
        SELECTION_QUERY,
    );
    const [theme, setTheme] = useBoardState<BoardTheme>(
        THEME_KEY,
        BoardTheme.Light,
        parseTheme,
        serializeTheme,
        THEME_QUERY,
    );

    const toggle = useCallback(
        (id: string) => {
            const next = new Set(selection);
            if (!next.delete(id)) {
                next.add(id);
            }
            setSelection(next);
        },
        [selection, setSelection],
    );

    const [eager, setEager] = useState(false);
    const [known, setKnown] = useState<ReadonlySet<string>>(new Set());

    const register = useCallback((id: string) => {
        setKnown((current) => new Set(current).add(id));
        return () =>
            setKnown((current) => {
                const next = new Set(current);
                next.delete(id);
                return next;
            });
    }, []);

    const board = useMemo(
        () =>
            new ScreenBoard({
                eager,
                known,
                onRegister: register,
                onToggle: toggle,
                selection,
                view,
            }),
        [view, selection, toggle, eager, known, register],
    );

    const downloadVisible = async (): Promise<void> => {
        flushSync(() => setEager(true));
        await document.fonts.ready;
        await new Promise<void>((resolve) =>
            requestAnimationFrame(() => resolve()),
        );
        const captures = Array.from(
            rootRef.current?.querySelectorAll<HTMLElement>(
                '.mino-tv__frame-wrap:not([hidden]) [data-mino-tv-capture]',
            ) ?? [],
        ).map((element) => ScreenCapture.fromElement(element));
        await screenExport.downloadAll(captures);
    };

    const tabs = [
        { key: BoardMode.All, label: menu.labels.text(MenuLabel.BoardAll) },
        ...menu.designs.map((design) => ({
            key: design.key,
            label: design.title,
        })),
        {
            key: BoardMode.Selection,
            label: `${menu.labels.text(MenuLabel.BoardCombination)} (${board.selectedCount})`,
        },
    ];

    return (
        <div className="mino-tv" ref={rootRef}>
            <div className="mino-tv__nav" data-mino-tv-toolbar>
                <div className="mino-tv__tabs" role="tablist">
                    {tabs.map((tab) => (
                        <button
                            aria-selected={view === tab.key}
                            className={clsx(
                                'mino-tv__tab',
                                view === tab.key && 'mino-tv__tab--active',
                            )}
                            key={tab.key}
                            onClick={() => crossfade(() => setView(tab.key))}
                            role="tab"
                            type="button"
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>
            <div className="mino-tv__actions" data-mino-tv-toolbar>
                <div
                    aria-label={menu.labels.text(MenuLabel.BoardTheme)}
                    className="mino-tv__tabs mino-tv__tabs--inline"
                    role="group"
                >
                    {Object.values(BoardTheme).map((value) => (
                        <button
                            aria-pressed={theme === value}
                            className={clsx(
                                'mino-tv__tab',
                                theme === value && 'mino-tv__tab--active',
                            )}
                            key={value}
                            onClick={() => crossfade(() => setTheme(value))}
                            type="button"
                        >
                            {menu.labels.text(THEME_LABELS[value])}
                        </button>
                    ))}
                </div>
                <button
                    className="mino-tv__btn mino-tv__btn--strong"
                    onClick={() => void downloadVisible()}
                    type="button"
                >
                    {menu.labels.text(MenuLabel.BoardDownloadVisible)}
                </button>
            </div>

            {view === BoardMode.Selection && board.selectedCount === 0 && (
                <p className="mino-tv__empty">
                    {menu.labels.text(MenuLabel.BoardSelectionEmpty)}
                </p>
            )}

            <LabelsContext.Provider value={menu.labels}>
                <BoardThemeContext.Provider value={theme}>
                    <ScreenBoardContext.Provider value={board}>
                        <ScreenPreviewContext.Provider value={showPreview}>
                            <div
                                className={clsx(
                                    'mino-tv__board',
                                    view !== BoardMode.All &&
                                        'mino-tv__board--flat',
                                )}
                            >
                                {menu.designs.map((design) => (
                                    <DesignBoard
                                        design={design}
                                        key={design.key}
                                        menu={menu}
                                    />
                                ))}
                            </div>
                        </ScreenPreviewContext.Provider>
                    </ScreenBoardContext.Provider>
                </BoardThemeContext.Provider>
                <ScreenPreviewDialog onClose={closePreview} preview={preview} />
            </LabelsContext.Provider>
        </div>
    );
}
