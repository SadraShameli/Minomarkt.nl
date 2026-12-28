import { isolated } from '@minomarkt/shared/isolated';

import { MessageType, showMessage } from '~/components/messages';
import {
    type DownloadFault,
    type DownloadJob,
    DownloadPhase,
    type DownloadState,
    FaultReason,
    ScreenProgress,
} from '~/features/menu-designs/board/board-state';
import {
    type BoardWords,
    faultText,
} from '~/features/menu-designs/board/board-words';

import { askFile, faultFrom } from './ask-file';
import { bundleName, bundleOf, type ReadyFile } from './bundle';
import { filesToMake, type FileToMake } from './files-to-make';
import { saveFile } from './save-file';

const IDLE: DownloadState = {
    current: null,
    faults: [],
    phase: DownloadPhase.Idle,
    progress: new Map(),
};

interface Delivery {
    readonly count: number;
    readonly name: string;
}

function idsOf(files: readonly Pick<FileToMake, 'screens'>[]): Set<string> {
    return new Set(files.flatMap(({ screens }) => screens.map(({ id }) => id)));
}

async function deliver(
    ready: readonly ReadyFile[],
    { locale }: BoardWords,
): Promise<Delivery> {
    const [only] = ready;
    if (only === undefined) {
        return { count: 0, name: '' };
    }
    if (ready.length === 1) {
        saveFile(only.file, only.name);

        return { count: 1, name: only.name };
    }
    const name = bundleName(new Date(), locale);
    saveFile(await bundleOf(ready), name);

    return { count: ready.length, name };
}

function tell(
    { faults, phase }: DownloadState,
    { count, name: fileName }: Delivery,
    words: BoardWords,
): void {
    const { locale, t } = words;
    if (phase === DownloadPhase.Failed) {
        const lines = [
            t('download.notMade'),
            ...faults.map((fault) => faultText(fault, words)),
        ];
        showMessage({
            kind: MessageType.Error,
            lines,
            text: lines.join(' '),
        });
    }
    if (phase === DownloadPhase.Stopped && count === 0) {
        showMessage({
            kind: MessageType.Info,
            text: t('download.stopped'),
        });
    }
    if (count > 0) {
        const name = isolated(fileName, locale);
        showMessage({
            kind: MessageType.Success,
            text:
                count === 1
                    ? t('download.done', { name })
                    : t('download.doneMany', { count, name }),
        });
    }
}

export function createDownloadJob(words: BoardWords): DownloadJob {
    const listeners = new Set<() => void>();
    let state = IDLE;
    let failed: readonly FileToMake[] = [];
    let stopping = new AbortController();

    const update = (changed: Partial<DownloadState>): void => {
        state = { ...state, ...changed };
        listeners.forEach((listener) => listener());
    };

    const mark = (
        ids: Iterable<string>,
        progressOf: (id: string) => ScreenProgress,
    ): ReadonlyMap<string, ScreenProgress> => {
        const progress = new Map(state.progress);
        for (const id of ids) {
            progress.set(id, progressOf(id));
        }

        return progress;
    };

    const isBusy = (): boolean => state.phase === DownloadPhase.Busy;

    const fail = (
        file: FileToMake,
        fault: Omit<DownloadFault, 'screens'>,
    ): void =>
        update({
            faults: [...state.faults, { ...fault, screens: file.screens }],
            progress: mark(idsOf([file]), () => ScreenProgress.Failed),
        });

    const make = async (
        file: FileToMake,
        waiting: ReadonlySet<string>,
        { signal }: AbortController,
    ): Promise<null | ReadyFile> => {
        const ids = idsOf([file]);
        const isKnownToFail = [...ids].some(
            (id) => state.progress.get(id) === ScreenProgress.Failed,
        );
        if (isKnownToFail) {
            update({ progress: mark(ids, () => ScreenProgress.Failed) });

            return null;
        }
        update({
            current: file.screens[0] ?? null,
            progress: mark(ids, () => ScreenProgress.Busy),
        });
        try {
            const made = await askFile(file.address, signal);
            update({
                progress: mark(ids, (id) =>
                    waiting.has(id)
                        ? ScreenProgress.Waiting
                        : ScreenProgress.Done,
                ),
            });

            return { file: made, name: file.name };
        } catch (error) {
            if (!signal.aborted) {
                const fault = faultFrom(error);
                if (fault.reason === FaultReason.Other) {
                    reportError(error);
                }
                fail(file, fault);
            }

            return null;
        }
    };

    const save = async (
        ready: readonly ReadyFile[],
        files: readonly FileToMake[],
    ): Promise<Delivery> => {
        try {
            return await deliver(ready, words);
        } catch (error) {
            reportError(error);
            const names = new Set(ready.map(({ name }) => name));
            const lost = files.filter(({ name }) => names.has(name));
            failed = [...failed, ...lost];
            for (const file of lost) {
                fail(file, { reason: FaultReason.Other });
            }

            return { count: 0, name: '' };
        }
    };

    const run = async (files: readonly FileToMake[]): Promise<void> => {
        if (isBusy() || files.length === 0) {
            return;
        }
        const own = new AbortController();
        const isAborted = (): boolean => own.signal.aborted;
        stopping = own;
        failed = [];
        state = IDLE;
        update({
            phase: DownloadPhase.Busy,
            progress: mark(idsOf(files), () => ScreenProgress.Waiting),
        });

        const ready: ReadyFile[] = [];
        for (const [place, file] of files.entries()) {
            if (isAborted()) {
                break;
            }
            const made = await make(file, idsOf(files.slice(place + 1)), own);
            if (made) {
                ready.push(made);
            } else if (!isAborted()) {
                failed = [...failed, file];
            }
        }

        const delivery = await save(ready, files);
        const isStopped = isAborted() && delivery.count === ready.length;
        update({
            current: null,
            phase: isStopped
                ? DownloadPhase.Stopped
                : failed.length > 0
                  ? DownloadPhase.Failed
                  : DownloadPhase.Done,
            progress: isStopped ? new Map() : state.progress,
        });
        tell(state, delivery, words);
    };

    return {
        clear: () => {
            if (!isBusy() && state !== IDLE) {
                failed = [];
                state = IDLE;
                listeners.forEach((listener) => listener());
            }
        },
        read: () => state,
        retry: () => void run(failed),
        start: (request) => void run(filesToMake(request, words.locale)),
        stop: () => stopping.abort(),
        subscribe: (listener) => {
            listeners.add(listener);

            return () => listeners.delete(listener);
        },
    };
}
