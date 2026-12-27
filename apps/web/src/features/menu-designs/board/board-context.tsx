'use client';

import { isolated } from '@minomarkt/shared/isolated';
import { useLocale, useTranslations } from 'next-intl';
import { useQueryStates } from 'nuqs';
import {
    createContext,
    type ReactNode,
    useCallback,
    useContext,
    useEffect,
    useEffectEvent,
    useMemo,
    useState,
    useSyncExternalStore,
} from 'react';

import { MessageType, showMessage } from '~/components/messages';
import type { DesignSettings } from '~/features/menu-designs/design-fields';
import type {
    Design,
    DesignScreen,
    DesignSource,
} from '~/features/menu-designs/designs/design';
import { DESIGNS } from '~/features/menu-designs/designs/registry';
import type {
    FileType,
    ScreenTheme,
} from '~/features/menu-designs/format/screen-format';
import type {
    LoadedDesign,
    LoadedDesigns,
} from '~/features/menu-designs/menu/load-designs';
import { indexMenu } from '~/features/menu-designs/menu/menu-index';

import {
    BOARD_KEYS,
    BOARD_PARSERS,
    chosenValue,
    type DownloadJob,
    DownloadPhase,
    type DownloadState,
    followMemory,
    forAddress,
    lastDownloaded,
    MemoryName,
    PRINT,
    readMemory,
    THEME,
    togglePrintKind,
    withoutScreens,
    withScreens,
    writeMemory,
} from './board-state';
import {
    type Board,
    type BoardDesign,
    type BoardScreen,
    toBoard,
    toBoardDesign,
} from './screens';

export interface BoardActions {
    readonly add: (screens: readonly BoardScreen[]) => void;
    readonly clear: () => void;
    readonly clearDownload: () => void;
    readonly download: () => void;
    readonly remove: (screens: readonly BoardScreen[], name: string) => void;
    readonly repeat: (() => void) | null;
    readonly retry: () => void;
    readonly setTheme: (theme: ScreenTheme) => void;
    readonly stop: () => void;
    readonly togglePrintKind: (kind: FileType) => void;
}

export interface BoardState {
    readonly actions: BoardActions;
    readonly board: Board;
    readonly download: DownloadState;
    readonly isComplete: boolean;
    readonly isStaff: boolean;
    readonly printKinds: readonly FileType[];
    readonly theme: ScreenTheme;
    readonly wantedDesign: null | string;
}

interface SourcedDesign {
    readonly kind: Design;
    readonly loaded: LoadedDesign;
    readonly source: DesignSource<DesignSettings>;
}

type FoundScreens = ReadonlyMap<string, readonly DesignScreen[]>;

const BoardContext = createContext<BoardState | null>(null);

export function useBoard(): BoardState {
    const state = useContext(BoardContext);
    if (state === null) {
        throw new Error('useBoard needs a BoardProvider around it');
    }

    return state;
}

function nothingOnServer(): null {
    return null;
}

function useMemory(name: MemoryName): null | string {
    return useSyncExternalStore(
        followMemory,
        () => readMemory(name),
        nothingOnServer,
    );
}

function MeasuredDesign({
    design: { kind, loaded, source },
    onFound,
}: {
    readonly design: SourcedDesign;
    readonly onFound: (
        address: string,
        screens: readonly DesignScreen[],
    ) => void;
}) {
    const { address } = loaded;
    const onScreens = useCallback(
        (screens: readonly DesignScreen[]) => onFound(address, screens),
        [address, onFound],
    );
    const { MeasuredScreens } = kind;

    return (
        MeasuredScreens && (
            <MeasuredScreens onScreens={onScreens} source={source} />
        )
    );
}

function useDesigns({ designs, menu }: LoadedDesigns) {
    const locale = useLocale();
    const t = useTranslations('menuSheets');
    const [found, setFound] = useState<FoundScreens>(new Map());
    const sourced = useMemo<readonly SourcedDesign[]>(() => {
        const index = indexMenu(menu, { locale, sheets: t });

        return designs.map((loaded) => ({
            kind: DESIGNS[loaded.key],
            loaded,
            source: { menu: index, t, values: loaded.values },
        }));
    }, [designs, locale, menu, t]);
    const known = useMemo<FoundScreens>(
        () =>
            new Map(
                sourced.flatMap(({ kind, loaded, source }) =>
                    kind.screens
                        ? [[loaded.address, kind.screens(source)] as const]
                        : [],
                ),
            ),
        [sourced],
    );
    const onFound = useCallback(
        (address: string, screens: readonly DesignScreen[]) =>
            setFound((past) => new Map(past).set(address, screens)),
        [],
    );
    const ready = useMemo<readonly BoardDesign[]>(
        () =>
            sourced.flatMap(({ kind, loaded, source }) => {
                const { address } = loaded;
                const drafts = known.get(address) ?? found.get(address);

                return drafts
                    ? [toBoardDesign(loaded, kind, source, drafts, locale)]
                    : [];
            }),
        [found, known, locale, sourced],
    );

    return { onFound, ready, sourced };
}

export function BoardProvider({
    children,
    isStaff,
    job,
    loaded,
}: {
    readonly children: ReactNode;
    readonly isStaff: boolean;
    readonly job: DownloadJob;
    readonly loaded: LoadedDesigns;
}) {
    const locale = useLocale();
    const t = useTranslations('menuBoard.receipt');
    const { onFound, ready, sourced } = useDesigns(loaded);
    const [query, setQuery] = useQueryStates(BOARD_PARSERS, {
        urlKeys: BOARD_KEYS,
    });
    const download = useSyncExternalStore(job.subscribe, job.read, job.read);
    const theme = chosenValue(query.theme, useMemory(MemoryName.Theme), THEME);
    const printKinds = chosenValue(
        query.print,
        useMemory(MemoryName.Print),
        PRINT,
    );
    const lastDownload = useMemory(MemoryName.LastDownload);
    const { selection } = query;
    const board = useMemo(
        () => toBoard(ready, selection ?? []),
        [ready, selection],
    );
    const repeatable = lastDownloaded(lastDownload, board.screens);

    const keepTheme = (next: ScreenTheme): void => {
        writeMemory(THEME.memory, THEME.serialize(next));
        void setQuery({ theme: forAddress(next, THEME) });
    };
    const keepPrintKinds = (next: readonly FileType[]): void => {
        writeMemory(PRINT.memory, PRINT.serialize(next));
        void setQuery({ print: forAddress(next, PRINT) });
    };
    const bringTogether = useEffectEvent(() => {
        keepTheme(chosenValue(query.theme, readMemory(THEME.memory), THEME));
        keepPrintKinds(
            chosenValue(query.print, readMemory(PRINT.memory), PRINT),
        );
    });

    useEffect(() => {
        bringTogether();
    }, []);

    const clearDownload = (): void => {
        if (job.read().phase !== DownloadPhase.Busy) {
            job.clear();
        }
    };
    const addIds = (ids: readonly string[]): void => {
        clearDownload();
        void setQuery((past) => ({
            selection: withScreens(past.selection, ids),
        }));
    };
    const offerBack = (screens: readonly BoardScreen[], text: string): void => {
        const ids = screens.map(({ id }) => id);
        showMessage({
            kind: MessageType.Success,
            text,
            undo: { key: ids.join(','), run: () => addIds(ids) },
        });
    };

    const actions: BoardActions = {
        add: (screens) => addIds(screens.map(({ id }) => id)),
        clear: () => {
            clearDownload();
            void setQuery({ selection: null });
            offerBack(board.chosen, t('cleared'));
        },
        clearDownload,
        download: () => {
            const { chosen, screens } = board;
            job.start({
                printKinds,
                screens: chosen.length > 0 ? chosen : screens,
                theme,
            });
            if (chosen.length > 0) {
                writeMemory(
                    MemoryName.LastDownload,
                    chosen.map(({ id }) => id).join(','),
                );
            }
        },
        remove: (screens, name) => {
            const ids = screens.map(({ id }) => id);
            clearDownload();
            void setQuery((past) => ({
                selection: withoutScreens(past.selection, ids),
            }));
            offerBack(screens, t('removed', { name: isolated(name, locale) }));
        },
        repeat: repeatable.length > 0 ? () => addIds(repeatable) : null,
        retry: job.retry,
        setTheme: (next) => {
            clearDownload();
            keepTheme(next);
        },
        stop: job.stop,
        togglePrintKind: (kind) => {
            clearDownload();
            keepPrintKinds(togglePrintKind(printKinds, kind));
        },
    };

    return (
        <BoardContext
            value={{
                actions,
                board,
                download,
                isComplete: ready.length === sourced.length,
                isStaff,
                printKinds,
                theme,
                wantedDesign: query.view,
            }}
        >
            {sourced
                .filter(({ kind }) => kind.MeasuredScreens)
                .map((design) => (
                    <MeasuredDesign
                        design={design}
                        key={design.loaded.address}
                        onFound={onFound}
                    />
                ))}
            {children}
        </BoardContext>
    );
}
