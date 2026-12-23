import { emit, MOTION_QUERY, Skeleton } from '~/scripts/utils';

import { ListChoices } from './list-choices';
import { currentPage, markPage } from './pager-marker';

enum ListSelector {
    List = '[data-mino-list]',
    Form = '[data-mino-list-form]',
    Input = '[data-mino-list-input]',
    ClearSearch = '[data-mino-list-clear-search]',
    ChoiceField = '[data-mino-list-choice-field]',
    Choices = '[data-mino-list-choices]',
    Choice = '[data-mino-list-choice][href]',
    Count = '[data-mino-list-count]',
    Clear = '[data-mino-list-clear]',
    Results = '[data-mino-list-results]',
    Page = '[data-mino-list-page][href]',
    ResultLink = 'a[href]:not([tabindex="-1"]), button',
    Entrance = '[data-mino-enter]',
}

enum HistoryEntry {
    None,
    Push,
    Replace,
}

export const LIST_LOADED_EVENT = 'mino:list:loaded';

const TYPING_PAUSE = 300;
const HEADER_SELECTOR = '[data-mino-header-bar]';
const HEADER_GAP = 24;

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

export class List {
    private readonly input: HTMLInputElement | null;

    private readonly choices: ListChoices | null;

    private request: AbortController | null = null;

    private skeleton: Skeleton | null = null;

    private typing = 0;

    private address = window.location.search;

    private constructor(
        public readonly root: HTMLElement,
        private readonly form: HTMLFormElement,
        private readonly results: HTMLElement,
    ) {
        this.input = form.querySelector<HTMLInputElement>(ListSelector.Input);
        const choices = form.querySelector<HTMLElement>(ListSelector.Choices);
        this.choices = choices ? new ListChoices(choices) : null;

        this.input?.addEventListener('input', () => {
            this.showClearSearch();
            window.clearTimeout(this.typing);
            this.request?.abort();
            this.cover([this.results]);
            this.typing = window.setTimeout(() => {
                void this.search();
            }, TYPING_PAUSE);
        });
        form.addEventListener('submit', (event) => {
            event.preventDefault();
            void this.search();
            this.input?.blur();
        });
        root.addEventListener('click', (event) => this.click(event));
        window.addEventListener('popstate', () => void this.goBack());
        this.showClearSearch();
        markPage(results, '');
    }

    public static mount(root: HTMLElement): List | null {
        const form = root.querySelector<HTMLFormElement>(ListSelector.Form);
        const results = root.querySelector<HTMLElement>(ListSelector.Results);

        return form && results ? new List(root, form, results) : null;
    }

    public refresh(): Promise<boolean> {
        return this.load(window.location.href, HistoryEntry.None, true);
    }

    private click(event: MouseEvent): void {
        const { target } = event;
        if (!(target instanceof Element) || !isPlainClick(event)) {
            return;
        }

        if (target.closest(ListSelector.ClearSearch)) {
            this.clearInput();
            void this.search();
            this.input?.focus({ preventScroll: true });

            return;
        }

        const page = target.closest<HTMLAnchorElement>(ListSelector.Page);
        const clear = target.closest<HTMLAnchorElement>(ListSelector.Clear);
        const link =
            page ??
            clear ??
            target.closest<HTMLAnchorElement>(ListSelector.Choice);
        if (!link) {
            return;
        }

        event.preventDefault();
        if (page) {
            void this.turnTo(page.href);
        } else if (clear) {
            this.clearInput();
            void this.load(clear.href, HistoryEntry.Push);
            (
                this.input ??
                this.form.querySelector<HTMLElement>(ListSelector.Choice)
            )?.focus({ preventScroll: true });
        } else {
            void this.load(link.href, HistoryEntry.Push);
        }
    }

    private async turnTo(url: string): Promise<void> {
        if (!(await this.load(url, HistoryEntry.Push))) {
            return;
        }

        const header =
            document.querySelector(HEADER_SELECTOR)?.getBoundingClientRect()
                .bottom ?? 0;
        window.scrollTo({
            behavior: window.matchMedia(MOTION_QUERY).matches
                ? 'smooth'
                : 'instant',
            top:
                this.root.getBoundingClientRect().top +
                window.scrollY -
                header -
                HEADER_GAP,
        });
        this.results
            .querySelector<HTMLElement>(ListSelector.ResultLink)
            ?.focus({ preventScroll: true });
    }

    private async goBack(): Promise<void> {
        if (window.location.search === this.address) {
            return;
        }

        window.clearTimeout(this.typing);
        if (this.input) {
            this.input.value =
                new URLSearchParams(window.location.search).get(
                    this.input.name,
                ) ?? '';
            this.showClearSearch();
        }
        await this.load(window.location.href, HistoryEntry.None);
    }

    private async search(): Promise<void> {
        window.clearTimeout(this.typing);
        const url = new URL(this.form.action);
        for (const [name, value] of new FormData(this.form)) {
            if (typeof value === 'string' && value.trim() !== '') {
                url.searchParams.set(name, value.trim());
            }
        }
        await this.load(url.href, HistoryEntry.Replace);
    }

    private async load(
        url: string,
        entry: HistoryEntry,
        isStill = false,
    ): Promise<boolean> {
        window.clearTimeout(this.typing);
        this.request?.abort();
        const request = new AbortController();
        this.request = request;
        this.cover(isStill ? [] : [this.results]);
        try {
            const response = await fetch(url, { signal: request.signal });
            const next = response.ok
                ? new DOMParser()
                      .parseFromString(await response.text(), 'text/html')
                      .querySelector<HTMLElement>(ListSelector.List)
                : null;
            if (!next) {
                window.location.assign(url);

                return false;
            }
            await this.skeleton?.shown;
            if (request.signal.aborted) {
                return false;
            }
            if (isStill) {
                next.querySelectorAll<HTMLElement>(
                    ListSelector.Entrance,
                ).forEach((element) => {
                    element.dataset.minoEntered = 'shown';
                });
            }
            this.show(next);
        } catch (error) {
            if (!isAborted(error)) {
                await this.uncover();
                emit('mino:toast', {
                    type: 'error',
                    message: window.MinoData.i18n.error,
                });
            }

            return false;
        }

        void this.uncover();
        if (entry === HistoryEntry.Push) {
            window.history.pushState(null, '', url);
        } else if (entry === HistoryEntry.Replace) {
            window.history.replaceState(null, '', url);
        }
        this.address = window.location.search;
        this.root.dispatchEvent(
            new Event(LIST_LOADED_EVENT, { bubbles: true }),
        );

        return true;
    }

    private cover(contents: readonly HTMLElement[]): void {
        this.skeleton ??= Skeleton.start({
            contents,
            marks: () => this.root.querySelectorAll(ListSelector.Count),
        });
    }

    private async uncover(): Promise<void> {
        const { skeleton } = this;
        this.skeleton = null;
        await skeleton?.end();
    }

    private show(next: HTMLElement): void {
        const previousPage = currentPage(this.results);
        const results = next.querySelector(ListSelector.Results);
        this.results.replaceChildren(...(results?.childNodes ?? []));
        markPage(this.results, previousPage);

        const count = this.root.querySelector(ListSelector.Count);
        const nextCount = next.querySelector(ListSelector.Count);
        if (count && nextCount) {
            count.textContent = nextCount.textContent;
        }

        const clear = this.root.querySelector<HTMLElement>(ListSelector.Clear);
        clear?.toggleAttribute(
            'hidden',
            next.querySelector(ListSelector.Clear)?.hasAttribute('hidden') ??
                true,
        );

        const field = this.form.querySelector<HTMLInputElement>(
            ListSelector.ChoiceField,
        );
        const nextField = next.querySelector<HTMLInputElement>(
            ListSelector.ChoiceField,
        );
        if (field && nextField) {
            field.value = nextField.value;
            field.disabled = nextField.disabled;
        }

        const choices = next.querySelector<HTMLElement>(ListSelector.Choices);
        if (choices) {
            this.choices?.update(choices);
        }
    }

    private clearInput(): void {
        if (this.input) {
            this.input.value = '';
        }
        this.showClearSearch();
    }

    private showClearSearch(): void {
        this.form
            .querySelector(ListSelector.ClearSearch)
            ?.toggleAttribute('hidden', !this.input?.value);
    }
}

export function initLists(root: HTMLElement): List[] {
    return [...root.querySelectorAll<HTMLElement>(ListSelector.List)]
        .map((list) => List.mount(list))
        .filter((list) => list !== null);
}
