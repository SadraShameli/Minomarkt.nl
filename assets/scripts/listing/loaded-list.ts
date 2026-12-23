import {
    AddressChange,
    changeAddress,
    emit,
    MOTION_QUERY,
    onReturn,
    Skeleton,
    type SkeletonPlace,
} from '~/scripts/utils';

enum LoadedListSelector {
    Page = '[data-mino-list-page][href]',
    HeaderBar = '[data-mino-header-bar]',
    Entrance = '[data-mino-enter]',
}

const LONGEST_WAIT = 20_000;

export enum HistoryEntry {
    None,
    Push,
    Replace,
}

export interface Visit {
    entry: HistoryEntry;
    isStill: boolean;
    previousPage: string;
}

function isPlainClick(event: MouseEvent): boolean {
    return !(
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
    );
}

function isAborted(error: unknown): boolean {
    return error instanceof DOMException && error.name === 'AbortError';
}

function currentAddress(): string {
    return window.location.pathname + window.location.search;
}

function addressAfter(answered: string, asked: string): string {
    const address = new URL(answered);
    address.hash = new URL(asked).hash;

    return address.href;
}

function showEntered(page: Document): void {
    page.querySelectorAll<HTMLElement>(LoadedListSelector.Entrance).forEach(
        (element) => {
            element.dataset.minoEntered = 'shown';
        },
    );
}

export abstract class LoadedList<Next> {
    protected readonly motion = window.matchMedia(MOTION_QUERY);

    private request: AbortController | null = null;

    private skeleton: Skeleton | null = null;

    private address = currentAddress();

    protected constructor(clicked: HTMLElement | Document) {
        clicked.addEventListener('click', (event) => {
            if (
                event instanceof MouseEvent &&
                event.target instanceof Element &&
                isPlainClick(event)
            ) {
                this.follow(event.target, event);
            }
        });
        onReturn(() => {
            if (currentAddress() !== this.address) {
                this.returned();
            }
        });
    }

    protected abstract read(page: Document): Next | null;

    protected abstract show(next: Next, visit: Visit): void;

    protected abstract waiting(url: string, visit: Visit): SkeletonPlace | null;

    protected abstract click(target: Element, event: MouseEvent): void;

    protected abstract showStart(): void;

    protected abstract firstLink(): HTMLElement | null;

    protected prepare(): void {}

    protected foresee(_url: URL): void {}

    protected replace(next: Next, visit: Visit, remember: () => void): void {
        this.show(next, visit);
        remember();
    }

    protected loaded(_next: Next): void {}

    protected failed(): void {}

    protected pageBefore(_link: HTMLElement): string {
        return '';
    }

    protected returned(): void {
        void this.load(window.location.href, HistoryEntry.None);
    }

    protected get scrolling(): ScrollBehavior {
        return this.motion.matches ? 'smooth' : 'instant';
    }

    protected get headerBottom(): number {
        return (
            document
                .querySelector(LoadedListSelector.HeaderBar)
                ?.getBoundingClientRect().bottom ?? 0
        );
    }

    protected scrollBelowHeader(
        top: number,
        gap: number,
        behavior = this.scrolling,
    ): void {
        window.scrollTo({
            behavior,
            top: top + window.scrollY - this.headerBottom - gap,
        });
    }

    protected cover(place: SkeletonPlace): void {
        this.skeleton ??= Skeleton.start(place);
    }

    protected cancel(): void {
        this.request?.abort();
    }

    protected async load(
        url: string,
        entry: HistoryEntry,
        { isStill = false, previousPage = '' }: Partial<Visit> = {},
    ): Promise<boolean> {
        const visit: Visit = { entry, isStill, previousPage };
        this.prepare();
        this.cancel();
        const request = new AbortController();
        this.request = request;
        this.foresee(new URL(url, window.location.href));
        const place = this.waiting(url, visit);
        if (place) {
            this.cover(place);
        }
        let next: Next | null = null;
        const patience = window.setTimeout(() => {
            request.abort(new DOMException(url, 'TimeoutError'));
        }, LONGEST_WAIT);
        try {
            const response = await fetch(url, { signal: request.signal });
            const page = response.ok
                ? new DOMParser().parseFromString(
                      await response.text(),
                      'text/html',
                  )
                : null;
            window.clearTimeout(patience);
            next = page ? this.read(page) : null;
            if (!page || next === null) {
                window.location.assign(url);

                return false;
            }
            await this.skeleton?.shown;
            if (request.signal.aborted) {
                return false;
            }
            if (isStill) {
                showEntered(page);
            }
            this.replace(next, visit, () => {
                this.remember(addressAfter(response.url, url), entry);
            });
        } catch (error) {
            window.clearTimeout(patience);
            if (!isAborted(error)) {
                await this.uncover();
                this.foresee(new URL(this.address, window.location.href));
                this.failed();
                emit('mino:toast', {
                    message: window.MinoData.i18n.error,
                    type: 'error',
                });
            }

            return false;
        }

        void this.uncover();
        this.loaded(next);

        return true;
    }

    private follow(target: Element, event: MouseEvent): void {
        const page = target.closest<HTMLAnchorElement>(LoadedListSelector.Page);
        if (page) {
            event.preventDefault();
            void this.turnTo(page);
        } else {
            this.click(target, event);
        }
    }

    private async turnTo(link: HTMLAnchorElement): Promise<void> {
        const isTurned = await this.load(link.href, HistoryEntry.Push, {
            previousPage: this.pageBefore(link),
        });
        if (isTurned) {
            this.showStart();
            this.firstLink()?.focus({ preventScroll: true });
        }
    }

    private remember(url: string, entry: HistoryEntry): void {
        if (entry === HistoryEntry.Push) {
            changeAddress(AddressChange.Push, url);
        } else if (entry === HistoryEntry.Replace) {
            changeAddress(AddressChange.Replace, url);
        }
        this.address = currentAddress();
    }

    private async uncover(): Promise<void> {
        const { skeleton } = this;
        this.skeleton = null;
        await skeleton?.end();
    }
}
