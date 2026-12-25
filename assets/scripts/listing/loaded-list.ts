import { ToastSource } from '~/scripts/types';
import {
    AddressChange,
    assertServed,
    changeAddress,
    emit,
    failureText,
    forgetFailures,
    MOTION_QUERY,
    onReturn,
    request,
    Skeleton,
    type SkeletonPlace,
} from '~/scripts/utils';

enum LoadedListSelector {
    Page = '[data-mino-list-page][href]',
    HeaderBar = '[data-mino-header-bar]',
    Entrance = '[data-mino-enter]',
}

export enum HistoryEntry {
    None,
    Push,
    Replace,
}

export interface Visit {
    entry: HistoryEntry;
    isStill: boolean;
    keepsTyped: boolean;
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

function currentAddress(): string {
    return window.location.pathname + window.location.search;
}

function addressAfter(answered: string, asked: string): string {
    const address = new URL(answered);
    address.hash = new URL(asked).hash;

    return address.href;
}

export function showEntered(page: ParentNode): void {
    page.querySelectorAll<HTMLElement>(LoadedListSelector.Entrance).forEach(
        (element) => {
            element.dataset.minoEntered = 'shown';
        },
    );
}

export abstract class LoadedList<Next> {
    protected readonly motion = window.matchMedia(MOTION_QUERY);

    private running: AbortController | null = null;

    private pending: string | null = null;

    private visiting: Promise<boolean> | null = null;

    private owesStep = false;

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

    protected prepare(_visit: Visit): void {}

    protected foresee(_url: URL): void {}

    protected replace(next: Next, visit: Visit, remember: () => void): void {
        this.show(next, visit);
        remember();
    }

    protected loaded(_next: Next): void {}

    protected failed(_visit: Visit): void {}

    protected pageBefore(_link: HTMLElement): string {
        return '';
    }

    protected returned(): void {
        void this.load(window.location.href, HistoryEntry.None, {
            keepsTyped: false,
        });
    }

    protected get pendingAddress(): URL | null {
        return this.pending === null ? null : new URL(this.pending);
    }

    protected entryOfWord(field: HTMLInputElement | null): HistoryEntry {
        const shown = new URL(this.address, window.location.href).searchParams;
        const isFirst =
            field !== null &&
            field.value.trim() !== '' &&
            (shown.get(field.name) ?? '') === '';

        return isFirst ? HistoryEntry.Push : HistoryEntry.Replace;
    }

    protected async idle(): Promise<void> {
        while (this.visiting) {
            await this.visiting;
        }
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
        this.running?.abort();
    }

    protected load(
        url: string,
        entry: HistoryEntry,
        {
            isStill = false,
            keepsTyped = true,
            previousPage = '',
        }: Partial<Visit> = {},
    ): Promise<boolean> {
        const visit: Visit = { entry, isStill, keepsTyped, previousPage };
        const address = new URL(url, window.location.href).href;
        if (isStill) {
            return this.visiting
                ? Promise.resolve(false)
                : this.fetchList(address, visit);
        }

        this.owesStep =
            entry === HistoryEntry.Push ||
            (entry === HistoryEntry.Replace && this.owesStep);
        const visiting = this.fetchList(address, visit);
        this.pending = address;
        this.visiting = visiting;
        void visiting.finally(() => {
            if (this.visiting === visiting) {
                this.pending = null;
                this.visiting = null;
            }
        });

        return visiting;
    }

    private async fetchList(address: string, visit: Visit): Promise<boolean> {
        this.prepare(visit);
        this.cancel();
        const running = new AbortController();
        this.running = running;
        this.foresee(new URL(address));
        const place = this.waiting(address, visit);
        if (place) {
            this.cover(place);
        }
        let next: Next | null = null;
        try {
            const answer = await request(
                address,
                async (response) => ({
                    html: await response.text(),
                    response,
                }),
                { signal: running.signal },
            );
            next = this.nextIn(answer.html, answer.response, visit);
            if (next === null) {
                if (visit.isStill) {
                    await this.uncover();
                    this.failed(visit);
                } else {
                    window.location.assign(address);
                }

                return false;
            }
            await this.skeleton?.shown;
            if (running.signal.aborted) {
                return false;
            }
            this.replace(next, visit, () => {
                this.remember(
                    addressAfter(answer.response.url, address),
                    visit.entry,
                );
            });
        } catch (error) {
            if (!running.signal.aborted) {
                await this.uncover();
            }
            if (!running.signal.aborted) {
                this.fail(error, visit);
            }

            return false;
        }

        void this.uncover();
        forgetFailures(ToastSource.List);
        this.loaded(next);

        return true;
    }

    private nextIn(
        html: string,
        response: Response,
        { isStill }: Visit,
    ): Next | null {
        assertServed(response);
        if (!response.ok) {
            return null;
        }

        const page = new DOMParser().parseFromString(html, 'text/html');
        if (isStill) {
            showEntered(page);
        }

        return this.read(page);
    }

    private fail(error: unknown, visit: Visit): void {
        if (visit.isStill) {
            this.failed(visit);

            return;
        }

        this.foresee(new URL(this.address, window.location.href));
        this.failed(visit);
        emit('mino:toast', {
            message: failureText(error),
            source: ToastSource.List,
            type: 'error',
        });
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
        if (entry !== HistoryEntry.None) {
            changeAddress(
                this.owesStep ? AddressChange.Push : AddressChange.Replace,
                url,
            );
            this.owesStep = false;
        }
        this.address = currentAddress();
    }

    private async uncover(): Promise<void> {
        const { skeleton } = this;
        this.skeleton = null;
        await skeleton?.end();
    }
}
