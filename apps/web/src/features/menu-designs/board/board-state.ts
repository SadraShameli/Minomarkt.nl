import { createParser, parseAsString } from 'nuqs/server';

import {
    FileType,
    ScreenTheme,
} from '~/features/menu-designs/format/screen-format';
import { Parameter } from '~/lib/parameters';

import type { BoardScreen } from './screens';

const THEME_WORDS = {
    [ScreenTheme.Dark]: 'donker',
    [ScreenTheme.Light]: 'licht',
} as const satisfies Readonly<Record<ScreenTheme, string>>;

export const MemoryName = {
    LastDownload: 'mino-board-last-download',
    Print: 'mino-board-print',
    Theme: 'mino-board-theme',
} as const;

export type MemoryName = (typeof MemoryName)[keyof typeof MemoryName];

export const DownloadPhase = {
    Busy: 'busy',
    Done: 'done',
    Failed: 'failed',
    Idle: 'idle',
    Stopped: 'stopped',
} as const;

export type DownloadPhase = (typeof DownloadPhase)[keyof typeof DownloadPhase];

export const ScreenProgress = {
    Busy: 'busy',
    Done: 'done',
    Failed: 'failed',
    Waiting: 'waiting',
} as const;

export type ScreenProgress =
    (typeof ScreenProgress)[keyof typeof ScreenProgress];

export const FaultReason = {
    Offline: 'offline',
    Other: 'other',
    Photo: 'photo',
    SignedOut: 'signed-out',
} as const;

export type FaultReason = (typeof FaultReason)[keyof typeof FaultReason];

export interface DownloadFault {
    readonly photo?: string | undefined;
    readonly reason: FaultReason;
    readonly screens: readonly BoardScreen[];
}

export interface DownloadState {
    readonly current: BoardScreen | null;
    readonly faults: readonly DownloadFault[];
    readonly phase: DownloadPhase;
    readonly progress: ReadonlyMap<string, ScreenProgress>;
}

export interface DownloadRequest {
    readonly printKinds: readonly FileType[];
    readonly screens: readonly BoardScreen[];
    readonly theme: ScreenTheme;
}

export interface DownloadJob {
    readonly clear: () => void;
    readonly read: () => DownloadState;
    readonly retry: () => void;
    readonly start: (request: DownloadRequest) => void;
    readonly stop: () => void;
    readonly subscribe: (listener: () => void) => () => void;
}

export interface KeptChoice<Value> {
    readonly memory: MemoryName;
    readonly parse: (text: string) => null | Value;
    readonly serialize: (value: Value) => string;
    readonly start: Value;
}

export const PRINT_KINDS: readonly FileType[] = [FileType.Pdf, FileType.Png];

function listOf(text: string): string[] {
    return text.split(',').filter(Boolean);
}

function textOf(list: readonly string[]): string {
    return list.join(',');
}

export const THEME: KeptChoice<ScreenTheme> = {
    memory: MemoryName.Theme,
    parse: (text) =>
        Object.values(ScreenTheme).find((theme) => theme === text) ?? null,
    serialize: (theme) => theme,
    start: ScreenTheme.Light,
};

export const PRINT: KeptChoice<readonly FileType[]> = {
    memory: MemoryName.Print,
    parse: (text) => {
        const asked = listOf(text);
        const kinds = PRINT_KINDS.filter((kind) => asked.includes(kind));

        return kinds.length > 0 ? kinds : null;
    },
    serialize: textOf,
    start: [FileType.Pdf],
};

function sameText<Value>(serialize: (value: Value) => string) {
    return (one: Value, other: Value): boolean =>
        serialize(one) === serialize(other);
}

export const BOARD_PARSERS = {
    print: createParser({
        eq: sameText(PRINT.serialize),
        parse: PRINT.parse,
        serialize: PRINT.serialize,
    }),
    selection: createParser<readonly string[]>({
        eq: sameText(textOf),
        parse: listOf,
        serialize: textOf,
    }),
    theme: createParser({
        parse: (word) =>
            Object.values(ScreenTheme).find(
                (theme) => THEME_WORDS[theme] === word,
            ) ?? null,
        serialize: (theme: ScreenTheme) => THEME_WORDS[theme],
    }),
    view: parseAsString,
};

export const BOARD_KEYS = {
    print: Parameter.File,
    selection: Parameter.Selection,
    theme: Parameter.Theme,
    view: Parameter.Design,
} as const satisfies Readonly<Record<keyof typeof BOARD_PARSERS, string>>;

export function chosenValue<Value>(
    inAddress: null | Value,
    inMemory: null | string,
    { parse, start }: KeptChoice<Value>,
): Value {
    return inAddress ?? (inMemory === null ? null : parse(inMemory)) ?? start;
}

export function forAddress<Value>(
    value: Value,
    { serialize, start }: KeptChoice<Value>,
): null | Value {
    return serialize(value) === serialize(start) ? null : value;
}

export function togglePrintKind(
    kinds: readonly FileType[],
    changed: FileType,
): readonly FileType[] {
    const next = PRINT_KINDS.filter(
        (kind) => kinds.includes(kind) !== (kind === changed),
    );

    return next.length > 0 ? next : kinds;
}

export function withScreens(
    selection: null | readonly string[],
    added: readonly string[],
): readonly string[] {
    return [...new Set([...(selection ?? []), ...added])].toSorted();
}

export function withoutScreens(
    selection: null | readonly string[],
    removed: readonly string[],
): null | readonly string[] {
    const kept = (selection ?? []).filter((id) => !removed.includes(id));

    return kept.length > 0 ? kept : null;
}

export function lastDownloaded(
    inMemory: null | string,
    screens: readonly BoardScreen[],
): string[] {
    const known = new Set(screens.map(({ id }) => id));

    return listOf(inMemory ?? '').filter((id) => known.has(id));
}

export function progressOf(
    screens: readonly BoardScreen[],
    { phase, progress }: Pick<DownloadState, 'phase' | 'progress'>,
): null | ScreenProgress {
    const steps = screens.map(({ id }) => progress.get(id));
    if (steps.includes(ScreenProgress.Failed)) {
        return ScreenProgress.Failed;
    }
    if (steps.every((step) => step === undefined)) {
        return null;
    }
    if (steps.every((step) => step === ScreenProgress.Done)) {
        return ScreenProgress.Done;
    }

    return phase === DownloadPhase.Busy &&
        steps.some((step) => step !== ScreenProgress.Waiting)
        ? ScreenProgress.Busy
        : ScreenProgress.Waiting;
}

const remembered = new Map<MemoryName, null | string>();
const listeners = new Set<() => void>();

function reportClosedMemory(error: unknown): void {
    if (!(error instanceof DOMException)) {
        throw error;
    }
    console.warn('The browser keeps no choices of the menu board', error);
}

function readBrowser(name: MemoryName): null | string {
    try {
        return window.localStorage.getItem(name);
    } catch (error) {
        reportClosedMemory(error);

        return null;
    }
}

export function readMemory(name: MemoryName): null | string {
    if (!remembered.has(name)) {
        remembered.set(name, readBrowser(name));
    }

    return remembered.get(name) ?? null;
}

export function writeMemory(name: MemoryName, text: string): void {
    if (readMemory(name) === text) {
        return;
    }
    remembered.set(name, text);
    try {
        window.localStorage.setItem(name, text);
    } catch (error) {
        reportClosedMemory(error);
    }
    listeners.forEach((listener) => listener());
}

export function followMemory(listener: () => void): () => void {
    listeners.add(listener);

    return () => listeners.delete(listener);
}
