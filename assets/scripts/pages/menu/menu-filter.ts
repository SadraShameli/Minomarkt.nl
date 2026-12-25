import {
    AddressChange,
    changeAddress,
    emit,
    Ga4Event,
    MOTION_QUERY,
    onReturn,
    pushEvent,
    Skeleton,
} from '~/scripts/utils';

import type { DishList } from './dish-list';
import type { DishSearch, FoundDishes } from './dish-search';

import { CalmChange } from './calm-change';

enum FilterSelector {
    Input = '[data-mino-list-input]',
    ClearWord = '[data-mino-list-clear-search]',
    Filter = '[data-mino-menu-filter]',
    Results = '[data-mino-menu-results]',
    Count = '[data-mino-list-count]',
    Clear = '[data-mino-list-clear]',
    Empty = '[data-mino-menu-empty]',
    Dish = '[data-mino-menu-dish]',
    Trigger = '[data-mino-quick-view], a[href]',
}

enum FilterParameter {
    Word = '_menu_search',
    Labels = '_menu_labels',
}

const FAILED_CLASS = 'mino-menu-card--failed';
const TYPING_PAUSE = 150;
const LABEL_FACET = 'menu_label';

export class MenuFilter {
    private readonly input: HTMLInputElement | null;

    private readonly filters: readonly HTMLButtonElement[];

    private readonly labels = new Set<string>();

    private found: FoundDishes | null = null;

    private word = '';

    private request = 0;

    private hasFailed = false;

    private skeleton: Skeleton | null = null;

    private typing = 0;

    private readonly calm: CalmChange;

    public constructor(
        private readonly card: HTMLElement,
        private readonly form: HTMLFormElement,
        private readonly search: DishSearch | null,
        private readonly dishes: DishList,
        private readonly onChange: () => void,
    ) {
        this.calm = new CalmChange(card, () => this.show());
        this.input = form.querySelector<HTMLInputElement>(FilterSelector.Input);
        this.filters = [
            ...card.querySelectorAll<HTMLButtonElement>(FilterSelector.Filter),
        ];
        for (const filter of this.filters) {
            filter.addEventListener('click', () => this.toggle(filter));
        }
        card.addEventListener('click', (event) => this.click(event));
        if (search) {
            this.listen(search);
        }
        onReturn(() => void this.returned());
    }

    public get isActive(): boolean {
        return this.word !== '' || this.labels.size > 0;
    }

    public async restore(): Promise<void> {
        const { labels, word } = this.inAddress;
        labels.forEach((label) => this.labels.add(label));
        if (this.input && this.search && word !== '') {
            this.input.value = word;
            await this.find();
        } else if (this.labels.size > 0) {
            this.calm.now();
        }
    }

    private get inAddress(): { labels: readonly string[]; word: string } {
        const parameters = new URLSearchParams(window.location.search);
        const labels = parameters.get(FilterParameter.Labels)?.split(',') ?? [];

        return {
            labels: this.filters
                .map((filter) => filter.dataset.minoMenuFilter ?? '')
                .filter((label) => labels.includes(label)),
            word: parameters.get(FilterParameter.Word)?.trim() ?? '',
        };
    }

    private async returned(): Promise<void> {
        const { labels, word } = this.inAddress;
        if (
            word === this.word &&
            labels.length === this.labels.size &&
            labels.every((label) => this.labels.has(label))
        ) {
            return;
        }

        this.labels.clear();
        this.forgetWord();
        if (this.input) {
            this.input.value = word;
        }
        await this.restore();
        if (word === '' && labels.length === 0) {
            this.calm.now();
        }
        this.uncover();
    }

    public clear(): void {
        if (this.input) {
            this.input.value = '';
        }
        this.labels.clear();
        this.forgetWord();
        this.calm.now();
        this.uncover();
    }

    private forgetWord(): void {
        window.clearTimeout(this.typing);
        this.request++;
        this.word = '';
        this.found = null;
    }

    private listen(search: DishSearch): void {
        this.input?.addEventListener('focus', () => search.prepare(), {
            once: true,
        });
        this.input?.addEventListener('input', () => {
            this.showClearWord();
            window.clearTimeout(this.typing);
            this.request++;
            this.cover();
            this.typing = window.setTimeout(
                () => void this.find(),
                this.input?.value.trim() === '' ? 0 : TYPING_PAUSE,
            );
        });
        this.form.addEventListener('submit', (event) => {
            event.preventDefault();
            this.input?.blur();
            void this.find().then(() => this.showCard());
        });
    }

    private showCard(): void {
        this.card.scrollIntoView({
            behavior: window.matchMedia(MOTION_QUERY).matches
                ? 'smooth'
                : 'instant',
            block: 'start',
        });
    }

    private toggle(filter: HTMLButtonElement): void {
        const label = filter.dataset.minoMenuFilter ?? '';
        if (!this.labels.delete(label)) {
            this.labels.add(label);
            pushEvent(Ga4Event.FilterMenu, {
                facet_name: LABEL_FACET,
                facet_value: label,
            });
        }
        this.showLabels();
        void this.calm.run();
    }

    private click(event: MouseEvent): void {
        const { target } = event;
        if (!(target instanceof Element)) {
            return;
        }

        if (target.closest(FilterSelector.ClearWord)) {
            if (this.input) {
                this.input.value = '';
            }
            void this.find();
            this.input?.focus({ preventScroll: true });
        } else if (target.closest(FilterSelector.Clear)) {
            event.preventDefault();
            if (this.input) {
                this.input.value = '';
            }
            this.labels.clear();
            this.showLabels();
            void this.find();
            (this.input ?? this.filters[0])?.focus({ preventScroll: true });
        } else if (target.closest(FilterSelector.Trigger)) {
            const id = target.closest<HTMLElement>(FilterSelector.Dish)?.dataset
                .minoMenuDish;
            if (this.found && id !== undefined) {
                this.search?.opened(this.found, id);
            }
        }
    }

    private async find(): Promise<void> {
        window.clearTimeout(this.typing);
        const word = this.input?.value.trim() ?? '';
        const request = ++this.request;
        if (word === '' || !this.search) {
            this.forgetWord();
            this.showClearWord();
            await this.calm.run();
            this.uncover();

            return;
        }

        this.cover();
        try {
            const found = await this.search.find(word);
            await this.skeleton?.shown;
            if (request !== this.request) {
                return;
            }

            const isNew = word !== this.word;
            this.word = word;
            this.found = found;
            await this.calm.run();
            this.uncover();
            if (isNew) {
                emit('mino:search:performed', { term: word });
                this.search.viewed(found);
            }
        } catch (error) {
            if (request !== this.request) {
                return;
            }
            console.error('[Mino Menu] Search failed', error);
            this.word = '';
            this.found = null;
            this.hasFailed = true;
            await this.calm.run();
            this.uncover();
        }
    }

    private cover(): void {
        if (!this.input?.value.trim()) {
            return;
        }

        this.skeleton ??= Skeleton.start({
            contents: this.dishes.panels.filter(({ hidden }) => !hidden),
            marks: () => this.card.querySelectorAll(FilterSelector.Count),
        });
    }

    private uncover(): void {
        void this.skeleton?.end();
        this.skeleton = null;
    }

    private show(): void {
        const count = this.dishes.show({
            ids: this.found ? new Set(this.found.ids) : null,
            labels: this.labels,
        });
        this.card.classList.remove(FAILED_CLASS);
        this.showLabels();
        this.showClearWord();
        this.showResults(count);
        if (this.hasFailed) {
            this.hasFailed = false;
            this.showFailure();
        }
        this.remember();
        this.onChange();
    }

    private showLabels(): void {
        for (const filter of this.filters) {
            filter.setAttribute(
                'aria-pressed',
                String(this.labels.has(filter.dataset.minoMenuFilter ?? '')),
            );
        }
    }

    private showResults(count: number): void {
        const results = this.card.querySelector<HTMLElement>(
            FilterSelector.Results,
        );
        const status = results?.querySelector(FilterSelector.Count);
        if (!results || !status) {
            return;
        }

        const {
            minoMenuResultsClearFilters: clearFilters = '',
            minoMenuResultsClearWord: clearWord = '',
            minoMenuResultsMany: many = '',
            minoMenuResultsOne: one = '',
        } = results.dataset;
        for (const clear of results.querySelectorAll(FilterSelector.Clear)) {
            (clear.querySelector('span') ?? clear).textContent =
                this.labels.size > 0 ? clearFilters : clearWord;
        }
        status.textContent = this.isActive
            ? count === 1
                ? one
                : many.replace('%s', String(count))
            : '';
        results
            .querySelector(FilterSelector.Clear)
            ?.toggleAttribute('hidden', !this.isActive || count === 0);
        results
            .querySelector(FilterSelector.Empty)
            ?.toggleAttribute('hidden', count > 0);
    }

    private showFailure(): void {
        const results = this.card.querySelector<HTMLElement>(
            FilterSelector.Results,
        );
        const status = results?.querySelector(FilterSelector.Count);
        this.card.classList.add(FAILED_CLASS);
        if (status) {
            status.textContent = results?.dataset.minoMenuResultsFailed ?? '';
        }
    }

    private showClearWord(): void {
        this.form
            .querySelector(FilterSelector.ClearWord)
            ?.toggleAttribute('hidden', !this.input?.value);
    }

    private remember(): void {
        const url = new URL(window.location.href);
        const values: Readonly<Record<FilterParameter, string>> = {
            [FilterParameter.Labels]: [...this.labels].join(','),
            [FilterParameter.Word]: this.word,
        };
        for (const [parameter, value] of Object.entries(values)) {
            if (value === '') {
                url.searchParams.delete(parameter);
            } else {
                url.searchParams.set(parameter, value);
            }
        }
        if (url.href !== window.location.href) {
            const { labels, word } = this.inAddress;
            const isFirst = this.isActive && labels.length === 0 && word === '';
            changeAddress(
                isFirst ? AddressChange.Push : AddressChange.Replace,
                url.href,
                window.history.state,
            );
        }
    }
}
