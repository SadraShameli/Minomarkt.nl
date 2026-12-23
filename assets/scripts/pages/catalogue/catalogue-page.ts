import { syncWishlist } from '~/scripts/blocks/wishlist';
import { ListChoices } from '~/scripts/listing/list-choices';
import { currentPage, markPage } from '~/scripts/listing/pager-marker';
import { initMovingRows, pageSpan } from '~/scripts/moving-row';
import { heldRowSpan } from '~/scripts/pages/held-section';
import { emit, Ga4Event, MOTION_QUERY, pushEvent } from '~/scripts/utils';

import { CategoryRail } from './category-rail';
import { FilterWindow } from './filter-window';
import { OrderBag } from './order-bag';
import { SearchFields } from './search-fields';

enum PageSelector {
    Page = '[data-mino-page="catalogue"]',
    Opening = '[data-mino-catalogue-opening]',
    List = '[data-mino-catalogue-list]',
    Part = '[data-mino-catalogue-part]',
    Results = '[data-mino-catalogue-part="results"]',
    Packages = '.mino-catalogue-packages',
    PackageLink = 'h3 a[href]',
    SideRows = '[data-mino-side-list]',
    Active = '[aria-current]',
    RailRow = '[data-mino-catalogue-rail-row]',
    Pizzas = '[data-mino-catalogue-part="pizzas"] [data-mino-list-choices]',
    Count = '[data-mino-catalogue-count]',
    Chosen = '[data-mino-catalogue-chosen]',
    Choice = '[data-mino-list-choice][href]',
    PagerLink = '[data-mino-list-page][href]',
    Remove = '[data-mino-catalogue-remove]',
    Clear = '[data-mino-list-clear]',
    FiltersOpen = '[data-mino-catalogue-filters-open]',
    CardLink = 'h2 a[href]',
    HeaderBar = '[data-mino-header-bar]',
}

enum HistoryEntry {
    None,
    Push,
    Replace,
}

const HEADER_GAP = 24;
const WORD_PROPERTY = '--longest-word';
const SIDE_MARKER = {
    marked: 'mino-side-list__rows--marked',
    marker: 'mino-side-list__marker',
    moving: 'mino-side-list__marker--moving',
};
const RAIL_MARKER = {
    marked: 'mino-catalogue-rail__row--marked',
    marker: 'mino-catalogue-rail__marker',
    moving: 'mino-catalogue-rail__marker--moving',
};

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

function packageLinks(section: Element | null): string {
    return [
        ...(section?.querySelectorAll<HTMLAnchorElement>(
            PageSelector.PackageLink,
        ) ?? []),
    ]
        .map(({ href }) => href)
        .join();
}

export class CataloguePage {
    private readonly rail: CategoryRail | null;

    private readonly bag: OrderBag | null;

    private readonly fields: SearchFields;

    private readonly filters: FilterWindow | null;

    private readonly rows: ReadonlyMap<PageSelector, ListChoices>;

    private pizzas: ListChoices | null;

    private request: AbortController | null = null;

    private address = currentAddress();

    private chosen: ReadonlyMap<string, string>;

    private term: string;

    private constructor(
        private readonly root: HTMLElement,
        private readonly list: HTMLElement,
        private readonly results: HTMLElement,
    ) {
        this.rail = CategoryRail.mount(root);
        this.bag = OrderBag.mount(root);
        this.fields = new SearchFields(root, (url) => {
            void this.load(url, HistoryEntry.Replace);
        });
        this.filters = FilterWindow.mount({
            changed: (url, isFirst) => {
                void this.load(
                    url,
                    isFirst ? HistoryEntry.Push : HistoryEntry.Replace,
                );
            },
            closed: () => this.showListStart('instant'),
        });
        this.rows = new Map(
            (
                [
                    [PageSelector.SideRows, SIDE_MARKER],
                    [PageSelector.RailRow, RAIL_MARKER],
                ] as const
            ).flatMap(([selector, marker]) => {
                const row = root.querySelector<HTMLElement>(selector);

                return row ? [[selector, new ListChoices(row, marker)]] : [];
            }),
        );
        this.showActiveRow('instant');
        this.pizzas = this.pizzaChoices();
        this.chosen = this.filters?.chosen() ?? new Map<string, string>();
        this.term = this.fields.term;
        markPage(results, '');

        root.addEventListener('click', (event) => this.click(event));
        window.addEventListener('popstate', () => {
            if (currentAddress() !== this.address) {
                void this.load(window.location.href, HistoryEntry.None);
            }
        });
    }

    public static mount(root: HTMLElement): CataloguePage | null {
        const list = root.querySelector<HTMLElement>(PageSelector.List);
        const results = list?.querySelector<HTMLElement>(PageSelector.Results);

        return list && results ? new CataloguePage(root, list, results) : null;
    }

    private click(event: MouseEvent): void {
        const { target } = event;
        if (!(target instanceof Element) || !isPlainClick(event)) {
            return;
        }

        const link = target.closest<HTMLAnchorElement>(
            [
                PageSelector.Choice,
                PageSelector.PagerLink,
                PageSelector.Remove,
                PageSelector.Clear,
            ].join(),
        );
        if (!link) {
            return;
        }

        event.preventDefault();
        if (link.matches(PageSelector.PagerLink)) {
            void this.turnTo(link.href);
        } else if (link.matches(PageSelector.Choice)) {
            void this.choose(link.href);
        } else {
            void this.takeAway(link);
        }
    }

    private async choose(url: string): Promise<void> {
        if (await this.load(url, HistoryEntry.Push)) {
            this.showListStart('instant');
        }
    }

    private async turnTo(url: string): Promise<void> {
        if (!(await this.load(url, HistoryEntry.Push))) {
            return;
        }

        this.showListStart(
            window.matchMedia(MOTION_QUERY).matches ? 'smooth' : 'instant',
        );
        this.results
            .querySelector<HTMLElement>(PageSelector.CardLink)
            ?.focus({ preventScroll: true });
    }

    private async takeAway(link: HTMLAnchorElement): Promise<void> {
        const isInWindow = this.filters?.contains(link) === true;
        if (!(await this.load(link.href, HistoryEntry.Push)) || isInWindow) {
            return;
        }

        const left = this.list.querySelector<HTMLElement>(PageSelector.Remove);
        const opener = [
            ...this.root.querySelectorAll<HTMLElement>(
                PageSelector.FiltersOpen,
            ),
        ].find((button) => button.offsetWidth > 0);
        (left ?? opener)?.focus({ preventScroll: true });
        this.showListStart('instant');
    }

    private showListStart(behavior: ScrollBehavior): void {
        if (this.rail?.isShown === true) {
            if (this.rail.isStuck) {
                window.scrollTo({ behavior, top: this.rail.restingScroll() });
            }

            return;
        }

        const header =
            document
                .querySelector(PageSelector.HeaderBar)
                ?.getBoundingClientRect().bottom ?? 0;
        const start =
            this.list.getBoundingClientRect().top +
            parseFloat(getComputedStyle(this.list).paddingTop);
        if (start < header) {
            window.scrollTo({
                behavior,
                top: window.scrollY + start - header - HEADER_GAP,
            });
        }
    }

    private async load(url: string, entry: HistoryEntry): Promise<boolean> {
        this.fields.stopWaiting();
        this.request?.abort();
        const request = new AbortController();
        this.request = request;
        this.root.setAttribute('aria-busy', 'true');
        try {
            const response = await fetch(url, { signal: request.signal });
            const next = response.ok
                ? new DOMParser().parseFromString(
                      await response.text(),
                      'text/html',
                  )
                : null;
            const page = next?.querySelector<HTMLElement>(PageSelector.Page);
            if (!next || !page) {
                window.location.assign(url);

                return false;
            }

            if (entry === HistoryEntry.Push) {
                window.history.pushState(null, '', response.url);
            } else if (entry === HistoryEntry.Replace) {
                window.history.replaceState(null, '', response.url);
            }
            this.address = currentAddress();
            document.title = next.title;
            this.show(page, entry === HistoryEntry.Replace);
        } catch (error) {
            if (!isAborted(error)) {
                window.location.assign(url);
            }

            return false;
        }

        this.root.removeAttribute('aria-busy');
        emit('mino:results:replaced', {});
        syncWishlist();
        this.report();

        return true;
    }

    private show(next: HTMLElement, keepsTyped: boolean): void {
        const previousPage = currentPage(this.results);
        this.bag?.update(next);
        this.fields.update(next, keepsTyped);
        this.rows.forEach((choices, selector) => {
            const row = next.querySelector<HTMLElement>(selector);
            if (row) {
                choices.update(row);
            }
        });
        this.showActiveRow(
            window.matchMedia(MOTION_QUERY).matches ? 'smooth' : 'instant',
        );
        this.showPizzas(next);
        this.showPackages(next);
        this.showParts(next);
        markPage(this.results, previousPage);
        this.copyText(next, PageSelector.Count);
        this.copyText(next, PageSelector.Chosen);

        this.filters?.update(next);

        const words = next
            .querySelector<HTMLElement>(PageSelector.Opening)
            ?.style.getPropertyValue(WORD_PROPERTY);
        this.root
            .querySelector<HTMLElement>(PageSelector.Opening)
            ?.style.setProperty(WORD_PROPERTY, words ?? '');
    }

    private showActiveRow(behavior: ScrollBehavior): void {
        const rows = this.root.querySelector<HTMLElement>(
            PageSelector.SideRows,
        );
        const active = rows?.querySelector<HTMLElement>(PageSelector.Active);
        const view = rows?.parentElement;
        if (!active || !view) {
            return;
        }

        const row = active.getBoundingClientRect();
        const { bottom, top } = view.getBoundingClientRect();
        if (row.top < top || row.bottom > bottom) {
            view.scrollTo({
                behavior,
                top:
                    view.scrollTop +
                    row.top -
                    top -
                    (view.clientHeight - row.height) / 2,
            });
        }
    }

    private showParts(next: HTMLElement): void {
        const parts = new Map(
            [...next.querySelectorAll<HTMLElement>(PageSelector.Part)].map(
                (part) => [part.dataset.minoCataloguePart, part],
            ),
        );
        for (const part of this.root.querySelectorAll<HTMLElement>(
            PageSelector.Part,
        )) {
            const other = parts.get(part.dataset.minoCataloguePart);
            const { minoCatalogueKey: key } = part.dataset;
            if (
                other &&
                (key === undefined || key !== other.dataset.minoCatalogueKey)
            ) {
                if (key !== undefined) {
                    part.dataset.minoCatalogueKey =
                        other.dataset.minoCatalogueKey;
                }
                part.replaceChildren(...other.childNodes);
            }
        }
        this.pizzas ??= this.pizzaChoices();
    }

    private showPizzas(next: HTMLElement): void {
        const choices = next.querySelector<HTMLElement>(PageSelector.Pizzas);
        const part = next.querySelector('[data-mino-catalogue-part="pizzas"]');
        if (this.pizzas && choices) {
            this.pizzas.update(choices);
            part?.remove();
        } else {
            this.pizzas = null;
        }
    }

    private showPackages(next: HTMLElement): void {
        const section = this.root.querySelector(PageSelector.Packages);
        const other = next.querySelector<HTMLElement>(PageSelector.Packages);
        if (
            !section ||
            !other ||
            packageLinks(section) === packageLinks(other)
        ) {
            return;
        }

        section.replaceWith(other);
        const moves = window.matchMedia(MOTION_QUERY).matches;
        initMovingRows(other, (track) =>
            moves ? (heldRowSpan(track) ?? (() => pageSpan(track))) : null,
        );
    }

    private copyText(next: HTMLElement, selector: PageSelector): void {
        const others = next.querySelectorAll<HTMLElement>(selector);
        this.root
            .querySelectorAll<HTMLElement>(selector)
            .forEach((element, order) => {
                const other = others[order];
                if (other) {
                    element.textContent = other.textContent;
                    element.hidden = other.hidden;
                }
            });
    }

    private pizzaChoices(): ListChoices | null {
        const choices = this.root.querySelector<HTMLElement>(
            PageSelector.Pizzas,
        );

        return choices ? new ListChoices(choices) : null;
    }

    private report(): void {
        const before = this.chosen;
        this.chosen = this.filters?.chosen() ?? before;
        this.chosen.forEach((value, name) => {
            if (value !== before.get(name)) {
                pushEvent(Ga4Event.FilterMenu, {
                    facet_name: name.replace(/^_/, ''),
                    facet_value: value,
                });
            }
        });

        const { term } = this.fields;
        if (term !== this.term) {
            this.term = term;
            emit('mino:search:performed', { term });
        }
    }
}
