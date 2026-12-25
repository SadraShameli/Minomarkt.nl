import {
    useCallback,
    useEffect,
    useMemo,
    useState,
    useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';

import {
    type BoardActions,
    BoardContext,
    BoardScreen,
    BoardTheme,
    BoardThemeContext,
    BoardWords,
    DesignGroups,
    DesignScreens,
    ExportStage,
    MenuReceipt,
    ScreenBoard,
    type ScreenDraft,
    ScreenViewer,
    useBoardThemeState,
    useLastDownload,
    usePrintTypes,
    useSelection,
    type ViewedScreens,
} from '~/scripts/menu-book-tv/board';
import {
    ExportFile,
    ExportJob,
    ExportPhase,
    type ExportSnapshot,
} from '~/scripts/menu-book-tv/export';
import {
    LabelsContext,
    type MenuDesign,
    MenuIndex,
    MenuLabel,
} from '~/scripts/menu-book-tv/menu';
import { variantFor } from '~/scripts/menu-book-tv/variants';
import { ToastType } from '~/scripts/types';
import { emit } from '~/scripts/utils';

import type { MenuPayload } from './types';

const VIEW_PARAM = 'view';

function screensOf(
    menu: MenuIndex,
    design: MenuDesign,
    drafts: readonly ScreenDraft[],
): DesignScreens {
    const variant = variantFor(design.variant);
    const { format, purpose, sizeLabel } = variant;

    return new DesignScreens(
        design,
        purpose,
        format,
        sizeLabel,
        drafts.map(
            (draft, index) =>
                new BoardScreen(
                    design,
                    format,
                    draft,
                    index + 1,
                    drafts.length,
                ),
        ),
        variant.onlyKinds(menu, design),
    );
}

function DesignSource({
    design,
    menu,
    onScreens,
}: {
    design: MenuDesign;
    menu: MenuIndex;
    onScreens: (design: MenuDesign, screens: readonly ScreenDraft[]) => void;
}) {
    const report = useCallback(
        (screens: readonly ScreenDraft[]) => onScreens(design, screens),
        [design, onScreens],
    );

    return useMemo(
        () => variantFor(design.variant).render(menu, design, report),
        [design, menu, report],
    );
}

export function MenuBookTv({
    payload,
    receiptRoot,
}: {
    payload: MenuPayload;
    receiptRoot: HTMLElement | null;
}) {
    const menu = useMemo(() => new MenuIndex(payload), [payload]);
    const words = useMemo(() => new BoardWords(menu.labels), [menu]);
    const [found, setFound] = useState<ReadonlyMap<string, DesignScreens>>(
        new Map(),
    );
    const addScreens = useCallback(
        (design: MenuDesign, screens: readonly ScreenDraft[]) =>
            setFound((past) =>
                new Map(past).set(design.key, screensOf(menu, design, screens)),
            ),
        [menu],
    );
    const [job] = useState(() => new ExportJob());
    const snapshot = useSyncExternalStore(job.subscribe, job.read);
    const reset = useCallback(() => job.reset(), [job]);
    const selection = useSelection(reset);
    const [theme, setTheme] = useBoardThemeState();
    const [printTypes, togglePrintType] = usePrintTypes();
    const [lastDownload, rememberDownload] = useLastDownload();
    const [viewed, setViewed] = useState<ViewedScreens | null>(null);

    const board = useMemo(
        () =>
            new ScreenBoard(
                menu.designs.flatMap((design) => found.get(design.key) ?? []),
                selection.ids,
            ),
        [found, menu, selection.ids],
    );
    const isComplete = board.designs.length === menu.designs.length;

    useEffect(() => {
        const key = new URLSearchParams(window.location.search).get(VIEW_PARAM);
        if (isComplete && key !== null) {
            document
                .querySelector(`[data-mino-design="${CSS.escape(key)}"]`)
                ?.scrollIntoView({ behavior: 'instant', block: 'center' });
        }
    }, [isComplete]);

    const tell = useCallback(
        ({ download, failures, phase, saved }: ExportSnapshot): void => {
            const { labels } = menu;
            if (phase === ExportPhase.Failed) {
                emit('mino:toast', {
                    message: [
                        labels.text(MenuLabel.ScreenCaptureFailed),
                        ...failures.map(({ cause, screen }) =>
                            words.failure(screen, cause),
                        ),
                    ].join(' '),
                    type: ToastType.Error,
                });
            }
            if (phase === ExportPhase.Stopped && saved.length === 0) {
                emit('mino:toast', {
                    message: labels.text(MenuLabel.DownloadStopped),
                    type: ToastType.Info,
                });
            }
            if (saved.length > 0) {
                emit('mino:toast', {
                    message:
                        saved.length === 1
                            ? labels.fill(MenuLabel.DownloadDone, download)
                            : labels.fill(
                                  MenuLabel.DownloadDoneMany,
                                  saved.length,
                                  download,
                              ),
                    type: ToastType.Success,
                });
            }
        },
        [menu, words],
    );

    const isDark = theme === BoardTheme.Dark;
    const { add, clear, remove } = selection;
    const actions = useMemo<BoardActions>(() => {
        const repeatable = board.existing(lastDownload);
        const run = (files: readonly ExportFile[]): Promise<void> =>
            job.run(files).then(tell);
        const offerBack = (
            screens: readonly BoardScreen[],
            message: string,
        ): void =>
            emit('mino:toast', {
                message,
                type: ToastType.Success,
                undo: () => add(screens.map(({ id }) => id)),
            });

        return {
            clear: () => {
                clear();
                offerBack(
                    board.chosen,
                    menu.labels.text(MenuLabel.ReceiptCleared),
                );
            },
            download: () => {
                const { chosen, screens } = board;
                void run(
                    ExportFile.of(
                        chosen.length > 0 ? chosen : screens,
                        printTypes,
                        isDark,
                    ),
                );
                if (chosen.length > 0) {
                    rememberDownload(chosen.map(({ id }) => id));
                }
            },
            downloadScreen: (screen, types) =>
                void run(
                    types.map((type) =>
                        ExportFile.single(screen, type, isDark),
                    ),
                ),
            remove: (screens, name) => {
                remove(screens.map(({ id }) => id));
                offerBack(
                    screens,
                    menu.labels.fill(MenuLabel.ReceiptRemoved, name),
                );
            },
            repeat: repeatable.length > 0 ? () => add(repeatable) : null,
            reset,
            retry: () => void job.retry().then(tell),
            setTheme: (next) => {
                reset();
                setTheme(next);
            },
            stop: () => job.stop(),
            togglePrintType: (type) => {
                reset();
                togglePrintType(type);
            },
            view: (screens, first) => setViewed({ first, screens }),
        };
    }, [
        add,
        board,
        clear,
        isDark,
        job,
        lastDownload,
        menu,
        printTypes,
        rememberDownload,
        remove,
        reset,
        setTheme,
        tell,
        togglePrintType,
    ]);

    const state = useMemo(
        () => ({
            actions,
            board,
            job: snapshot,
            printTypes,
            selection,
            theme,
        }),
        [actions, board, printTypes, selection, snapshot, theme],
    );
    const receipt = <MenuReceipt />;

    return (
        <LabelsContext.Provider value={menu.labels}>
            <BoardThemeContext.Provider value={theme}>
                {menu.designs.map((design) => (
                    <DesignSource
                        design={design}
                        key={design.key}
                        menu={menu}
                        onScreens={addScreens}
                    />
                ))}
                <BoardContext.Provider value={state}>
                    <DesignGroups />
                    {receiptRoot ? createPortal(receipt, receiptRoot) : receipt}
                    {viewed && (
                        <ScreenViewer
                            onClose={() => setViewed(null)}
                            viewed={viewed}
                        />
                    )}
                </BoardContext.Provider>
                <ExportStage job={job} />
            </BoardThemeContext.Provider>
        </LabelsContext.Provider>
    );
}
