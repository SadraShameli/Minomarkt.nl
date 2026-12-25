import type { SkeletonPlace } from '~/scripts/utils';

import { ListChoices } from './list-choices';
import { HistoryEntry, LoadedList, type Visit } from './loaded-list';
import {
    currentPage,
    foreseePage,
    markPage,
    restorePage,
} from './pager-marker';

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
    ResultLink = 'a[href]:not([tabindex="-1"]), button',
}

export const LIST_LOADED_EVENT = 'mino:list:loaded';

const TYPING_PAUSE = 300;
const HEADER_GAP = 24;

export class List extends LoadedList<HTMLElement> {
    private readonly input: HTMLInputElement | null;

    private readonly choices: ListChoices | null;

    private typing = 0;

    private constructor(
        public readonly root: HTMLElement,
        private readonly form: HTMLFormElement,
        private readonly results: HTMLElement,
    ) {
        super(root);
        this.input = form.querySelector<HTMLInputElement>(ListSelector.Input);
        const choices = form.querySelector<HTMLElement>(ListSelector.Choices);
        this.choices = choices ? new ListChoices(choices) : null;

        this.input?.addEventListener('input', () => {
            this.showClearSearch();
            this.stopWaiting();
            this.cancel();
            this.cover(this.changing([this.results]));
            this.typing = window.setTimeout(() => {
                void this.search();
            }, TYPING_PAUSE);
        });
        form.addEventListener('submit', (event) => {
            event.preventDefault();
            void this.search();
            this.input?.blur();
        });
        this.showClearSearch();
        markPage(results, '');
    }

    public static mount(root: HTMLElement): List | null {
        const form = root.querySelector<HTMLFormElement>(ListSelector.Form);
        const results = root.querySelector<HTMLElement>(ListSelector.Results);

        return form && results ? new List(root, form, results) : null;
    }

    public async refresh(): Promise<boolean> {
        await this.idle();

        return this.load(window.location.href, HistoryEntry.None, {
            isStill: true,
        });
    }

    protected click(target: Element, event: MouseEvent): void {
        if (target.closest(ListSelector.ClearSearch)) {
            this.clearInput();
            void this.search();
            this.input?.focus({ preventScroll: true });

            return;
        }

        const clear = target.closest<HTMLAnchorElement>(ListSelector.Clear);
        const link =
            clear ?? target.closest<HTMLAnchorElement>(ListSelector.Choice);
        if (!link) {
            return;
        }

        event.preventDefault();
        if (clear) {
            this.clearInput();
        }
        void this.load(
            clear ? link.href : this.choose(link),
            HistoryEntry.Push,
        );
        if (clear) {
            this.form
                .querySelector<HTMLElement>(ListSelector.Choice)
                ?.focus({ preventScroll: true });
        }
    }

    protected override prepare({ isStill }: Visit): void {
        if (!isStill) {
            this.stopWaiting();
        }
    }

    private stopWaiting(): void {
        window.clearTimeout(this.typing);
    }

    protected override foresee(url: URL): void {
        foreseePage(this.results, url);
        const field = this.choiceField;
        if (field) {
            const value = url.searchParams.get(field.name) ?? '';
            field.value = value;
            field.disabled = value === '';
            this.choices?.mark(value);
        }
    }

    protected override returned(): void {
        if (this.input) {
            this.input.value =
                new URLSearchParams(window.location.search).get(
                    this.input.name,
                ) ?? '';
            this.showClearSearch();
        }
        super.returned();
    }

    protected read(page: Document): HTMLElement | null {
        return page.querySelector<HTMLElement>(ListSelector.List);
    }

    protected waiting(
        _url: string,
        { isStill }: { isStill: boolean },
    ): SkeletonPlace {
        return this.changing(isStill ? [] : [this.results]);
    }

    protected override failed(): void {
        restorePage(this.results);
    }

    protected override loaded(): void {
        this.root.dispatchEvent(
            new Event(LIST_LOADED_EVENT, { bubbles: true }),
        );
    }

    protected showStart(): void {
        this.scrollBelowHeader(
            this.root.getBoundingClientRect().top,
            HEADER_GAP,
        );
    }

    protected firstLink(): HTMLElement | null {
        return this.results.querySelector<HTMLElement>(ListSelector.ResultLink);
    }

    protected show(next: HTMLElement): void {
        const previousPage = currentPage(this.results);
        const results = next.querySelector(ListSelector.Results);
        if (results) {
            this.keepTogether(results);
        }
        this.results.replaceChildren(...(results?.childNodes ?? []));
        markPage(this.results, previousPage);

        const count = this.root.querySelector(ListSelector.Count);
        const nextCount = next.querySelector(ListSelector.Count);
        if (count && nextCount) {
            count.textContent = nextCount.textContent;
        }

        const clear = this.root.querySelector<HTMLElement>(ListSelector.Clear);
        const nextClear = next.querySelector<HTMLElement>(ListSelector.Clear);
        const isUnfiltered = nextClear?.hasAttribute('hidden') ?? true;
        clear?.toggleAttribute('hidden', isUnfiltered);
        if (clear && nextClear && !isUnfiltered) {
            clear.replaceChildren(...nextClear.childNodes);
        }

        const field = this.choiceField;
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

    private get choiceField(): HTMLInputElement | null {
        return this.form.querySelector<HTMLInputElement>(
            ListSelector.ChoiceField,
        );
    }

    private choose(link: HTMLAnchorElement): string {
        const url = new URL(link.href);
        const field = this.choiceField;
        const value = this.choices?.valueAfter(link) ?? '';
        if (field && value !== '') {
            url.searchParams.set(field.name, value);
        } else if (field) {
            url.searchParams.delete(field.name);
        }
        const word = this.input?.value.trim() ?? '';
        if (this.input && word !== '') {
            url.searchParams.set(this.input.name, word);
        } else if (this.input) {
            url.searchParams.delete(this.input.name);
        }

        return url.href;
    }

    private changing(contents: readonly HTMLElement[]): SkeletonPlace {
        return {
            contents,
            marks: () => this.root.querySelectorAll(ListSelector.Count),
        };
    }

    private async search(): Promise<void> {
        const url = new URL(this.form.action);
        for (const [name, value] of new FormData(this.form)) {
            if (typeof value === 'string' && value.trim() !== '') {
                url.searchParams.set(name, value.trim());
            }
        }
        await this.load(url.href, this.entryOfWord(this.input));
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
