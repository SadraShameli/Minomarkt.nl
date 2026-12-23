import type { BoardScreen } from '~/scripts/menu-book-tv/board';

import { MissingStageError } from '~/scripts/menu-book-tv/errors';

import type { ExportFile } from './ExportFile';

import { type PrintedPage, printDocument } from './PrintDocument';
import { saveFile } from './saveFile';
import { ZipFile } from './ZipFile';

export enum ExportPhase {
    Idle = 'idle',
    Busy = 'busy',
    Done = 'done',
    Stopped = 'stopped',
    Failed = 'failed',
}

export enum ScreenProgress {
    Waiting = 'waiting',
    Busy = 'busy',
    Done = 'done',
    Failed = 'failed',
}

export interface ExportFailure {
    readonly screen: BoardScreen;
    readonly cause: unknown;
}

export interface ExportSnapshot {
    readonly phase: ExportPhase;
    readonly current: BoardScreen | null;
    readonly progress: ReadonlyMap<string, ScreenProgress>;
    readonly failures: readonly ExportFailure[];
    readonly saved: readonly string[];
    readonly download: string;
}

export type ScreenRenderer = (
    screen: BoardScreen,
    signal: AbortSignal,
) => Promise<Blob>;

const IDLE: ExportSnapshot = {
    current: null,
    download: '',
    failures: [],
    phase: ExportPhase.Idle,
    progress: new Map(),
    saved: [],
};

class FailedScreen extends Error {}

export class ExportJob {
    private snapshot = IDLE;

    private readonly listeners = new Set<() => void>();

    private stopping: AbortController | null = null;

    private failedFiles: readonly ExportFile[] = [];

    private renderer: ScreenRenderer | null = null;

    attach(renderer: ScreenRenderer): () => void {
        this.renderer = renderer;

        return () => {
            this.renderer = null;
        };
    }

    readonly subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);

        return () => this.listeners.delete(listener);
    };

    readonly read = (): ExportSnapshot => this.snapshot;

    get isBusy(): boolean {
        return this.snapshot.phase === ExportPhase.Busy;
    }

    stop(): void {
        this.stopping?.abort();
    }

    reset(): void {
        if (!this.isBusy && this.snapshot !== IDLE) {
            this.failedFiles = [];
            this.update(IDLE);
        }
    }

    retry(): Promise<ExportSnapshot> {
        return this.run(this.failedFiles);
    }

    async run(files: readonly ExportFile[]): Promise<ExportSnapshot> {
        if (this.isBusy || files.length === 0) {
            return this.snapshot;
        }
        const stopping = new AbortController();
        this.stopping = stopping;
        this.failedFiles = [];
        this.update({
            ...IDLE,
            phase: ExportPhase.Busy,
            progress: new Map(
                files.flatMap(({ screens }) =>
                    screens.map(({ id }) => [id, ScreenProgress.Waiting]),
                ),
            ),
        });

        const images = new Map<string, Blob>();
        const ready: { file: Blob; name: string }[] = [];
        const failed: ExportFile[] = [];
        for (const [index, file] of files.entries()) {
            if (stopping.signal.aborted) {
                break;
            }
            try {
                ready.push({
                    file: await this.make(file, images, stopping.signal),
                    name: file.name,
                });
            } catch (error) {
                if (stopping.signal.aborted) {
                    break;
                }
                if (!(error instanceof FailedScreen)) {
                    this.fail(file.screens[0], error);
                }
                failed.push(file);
            }
            this.forget(images, files.slice(index + 1));
        }

        const download = await this.deliver(ready);
        this.failedFiles = failed;
        this.finish(
            stopping.signal.aborted,
            ready.map(({ name }) => name),
            download,
        );

        return this.snapshot;
    }

    private async make(
        file: ExportFile,
        images: Map<string, Blob>,
        signal: AbortSignal,
    ): Promise<Blob> {
        const pages: PrintedPage[] = [];
        for (const screen of file.screens) {
            pages.push({
                format: screen.format,
                image: await this.image(screen, images, signal),
            });
        }
        const [page] = pages;

        return file.type.paged || page === undefined
            ? printDocument(file.name, pages)
            : page.image;
    }

    private async image(
        screen: BoardScreen,
        images: Map<string, Blob>,
        signal: AbortSignal,
    ): Promise<Blob> {
        const known = images.get(screen.id);
        if (known) {
            return known;
        }
        if (this.snapshot.failures.some((past) => past.screen === screen)) {
            throw new FailedScreen(screen.id);
        }
        signal.throwIfAborted();
        this.mark(screen, ScreenProgress.Busy);
        try {
            if (this.renderer === null) {
                throw new MissingStageError();
            }
            const image = await this.renderer(screen, signal);
            images.set(screen.id, image);
            this.mark(screen, ScreenProgress.Done);

            return image;
        } catch (error) {
            signal.throwIfAborted();
            this.fail(screen, error);
            throw new FailedScreen(screen.id);
        }
    }

    private async deliver(
        ready: readonly { file: Blob; name: string }[],
    ): Promise<string> {
        const [only] = ready;
        if (only === undefined) {
            return '';
        }
        if (ready.length === 1) {
            saveFile(only.file, only.name);

            return only.name;
        }
        const zip = new ZipFile();
        for (const { file, name } of ready) {
            await zip.add(name, file);
        }
        const name = `menu-mino-${new Date().toLocaleDateString('sv-SE')}.zip`;
        saveFile(zip.finish(), name);

        return name;
    }

    private finish(
        isStopped: boolean,
        saved: readonly string[],
        download: string,
    ): void {
        const hasFailures = this.snapshot.failures.length > 0;
        this.update({
            ...this.snapshot,
            current: null,
            download,
            phase: isStopped
                ? ExportPhase.Stopped
                : hasFailures
                  ? ExportPhase.Failed
                  : ExportPhase.Done,
            progress: isStopped ? new Map() : this.snapshot.progress,
            saved,
        });
    }

    private forget(
        images: Map<string, Blob>,
        next: readonly ExportFile[],
    ): void {
        const needed = new Set(
            next.flatMap(({ screens }) => screens.map(({ id }) => id)),
        );
        for (const id of images.keys()) {
            if (!needed.has(id)) {
                images.delete(id);
            }
        }
    }

    private fail(screen: BoardScreen | undefined, cause: unknown): void {
        console.error('[Mino TV] screen capture failed', cause);
        if (screen) {
            this.update({
                ...this.snapshot,
                failures: [...this.snapshot.failures, { cause, screen }],
            });
            this.mark(screen, ScreenProgress.Failed);
        }
    }

    private mark(screen: BoardScreen, progress: ScreenProgress): void {
        this.update({
            ...this.snapshot,
            current:
                progress === ScreenProgress.Busy
                    ? screen
                    : this.snapshot.current,
            progress: new Map(this.snapshot.progress).set(screen.id, progress),
        });
    }

    private update(snapshot: ExportSnapshot): void {
        this.snapshot = snapshot;
        this.listeners.forEach((listener) => listener());
    }
}
