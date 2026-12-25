import { syncWishlist } from '~/scripts/blocks/wishlist';
import { ListChoices } from '~/scripts/listing/list-choices';
import {
    HistoryEntry,
    LoadedList,
    showEntered,
    type Visit,
} from '~/scripts/listing/loaded-list';
import { currentPage, markPage } from '~/scripts/listing/pager-marker';
import { elementsAfter, glideEdge, play } from '~/scripts/motion';
import { initMovingRows } from '~/scripts/moving-row';
import {
    cartHash,
    emit,
    Ga4Event,
    on,
    pushEvent,
    type SkeletonPlace,
} from '~/scripts/utils';

import { CatalogueBar } from './catalogue-bar';
import { CategorySheet } from './category-sheet';
import { DishCounts } from './dish-counts';
import { FilterWindow } from './filter-window';
import { OrderBag } from './order-bag';
import { SearchFields } from './search-fields';

enum PageSelector {
    Page = '[data-mino-page="catalogue"]',
    Opening = '[data-mino-catalogue-opening]',
    Moment = '[data-mino-catalogue-opening] > [data-mino-enter]',
    Bag = '[data-mino-catalogue-bag]',
    List = '[data-mino-catalogue-list]',
    Part = '[data-mino-catalogue-part]',
    Results = '[data-mino-catalogue-part="results"]',
    Packages = '.mino-catalogue-packages',
    PackageLink = 'h3 a[href]',
    SideRows = '.mino-catalogue__side [data-mino-side-list]',
    SheetRows = '[data-mino-catalogue-sheet] [data-mino-side-list]',
    Active = '[aria-current]',
    Kinds = '[data-mino-catalogue-part="kinds"] [data-mino-list-choices]',
    Count = '[data-mino-catalogue-count]',
    Chosen = '[data-mino-catalogue-chosen]',
    FiltersCount = '[data-mino-catalogue-filters-count]',
    Choice = '[data-mino-list-choice][href]',
    Everything = '[data-mino-list-choice=""][href]',
    Remove = '[data-mino-catalogue-remove]',
    Clear = '[data-mino-list-clear]',
    FiltersOpen = '[data-mino-catalogue-filters-open]',
    CardLink = 'h2 a[href]',
}

const HEADER_GAP = 24;
const STACKED_GAP = 14;
const CART_PARAMETER = '_cart';
const PAGE_PARAMETER = '_paged';
const STACKED_QUERY = '(max-width: 1000px)';
const MOMENT_TIMING = { duration: 160, easing: 'ease-out' };
const SIDE_MARKER = {
    marked: 'mino-side-list__rows--marked',
    marker: 'mino-side-list__marker',
    moving: 'mino-side-list__marker--moving',
};

function packageLinks(section: Element | null): string {
    return [
        ...(section?.querySelectorAll<HTMLAnchorElement>(
            PageSelector.PackageLink,
        ) ?? []),
    ]
        .map(({ href }) => href)
        .join();
}

function groupOf(choices: Element | null): string {
    return (
        choices?.querySelector<HTMLElement>(PageSelector.Choice)?.dataset
            .minoListChoice ?? ''
    );
}

export class CataloguePage extends LoadedList<Document> {
    private readonly stacked = window.matchMedia(STACKED_QUERY);

    private readonly bar: CatalogueBar | null;

    private readonly sheet: CategorySheet | null;

    private readonly bag: OrderBag | null;

    private readonly fields: SearchFields;

    private readonly filters: FilterWindow | null;

    private readonly rows: ReadonlyMap<PageSelector, ListChoices>;

    private kinds: ListChoices | null;

    private glides: readonly Animation[] = [];

    private unchosen: ReadonlyMap<ListChoices, string> = new Map();

    private matched: string | null = null;

    private chosen: ReadonlyMap<string, string>;

    private term: string;

    private constructor(
        private readonly root: HTMLElement,
        private readonly list: HTMLElement,
        private readonly results: HTMLElement,
    ) {
        super(document);
        this.sheet = CategorySheet.mount();
        this.bar = CatalogueBar.mount({
            cleared: (search) => this.fields.send(search),
            opened: () => this.showListStart(this.scrolling),
        });
        this.bag = OrderBag.mount(root);
        this.fields = new SearchFields(
            (url, field) => void this.search(url, field),
        );
        this.filters = FilterWindow.mount({
            changed: (url, isFirst) => {
                void this.load(
                    this.withWord(url),
                    isFirst ? HistoryEntry.Push : HistoryEntry.Replace,
                );
            },
            closed: () => this.showListStart('instant'),
        });
        this.rows = new Map(
            [PageSelector.SideRows, PageSelector.SheetRows].flatMap(
                (selector) => {
                    const rows = document.querySelector<HTMLElement>(selector);

                    return rows
                        ? [[selector, new ListChoices(rows, SIDE_MARKER)]]
                        : [];
                },
            ),
        );
        this.showActiveRow('instant');
        this.showActiveKind();
        this.kinds = this.kindChoices();
        this.chosen = this.filters?.chosen() ?? new Map<string, string>();
        this.term = this.fields.term;
        markPage(results, '');

        new DishCounts(root, () => void this.refresh());
        void this.matchCart(root.dataset.minoCartHash);
        this.stacked.addEventListener('change', () => void this.refresh());
        on('mino:cart:elsewhere', () => void this.refresh());
    }

    public static mount(root: HTMLElement): CataloguePage | null {
        const list = root.querySelector<HTMLElement>(PageSelector.List);
        const results = list?.querySelector<HTMLElement>(PageSelector.Results);

        return list && results ? new CataloguePage(root, list, results) : null;
    }

    protected override prepare({ isStill }: Visit): void {
        if (!isStill) {
            this.fields.stopWaiting();
        }
        this.root.setAttribute('aria-busy', 'true');
    }

    protected read(page: Document): Document | null {
        return page.querySelector(PageSelector.Page) ? page : null;
    }

    protected waiting(_url: string, { isStill }: Visit): SkeletonPlace | null {
        return isStill
            ? null
            : {
                  contents: [this.results],
                  marks: () =>
                      document.querySelectorAll(
                          `${PageSelector.Count}, ${PageSelector.FiltersCount}`,
                      ),
              };
    }

    protected override replace(
        next: Document,
        visit: Visit,
        remember: () => void,
    ): void {
        remember();
        this.show(next, visit);
    }

    protected override loaded(next: Document): void {
        document.title = next.title;
        this.unchosen = new Map();
        this.root.removeAttribute('aria-busy');
        emit('mino:results:replaced', {});
        syncWishlist();
        this.report();
        void this.matchCart(
            next.querySelector<HTMLElement>(PageSelector.Page)?.dataset
                .minoCartHash,
        );
    }

    protected override failed({ isStill }: Visit): void {
        this.root.removeAttribute('aria-busy');
        if (isStill) {
            return;
        }
        this.filters?.restore();
        this.unchosen.forEach((value, choices) => choices.mark(value));
        this.unchosen = new Map();
    }

    protected showStart(): void {
        this.showListStart(this.scrolling);
    }

    protected firstLink(): HTMLElement | null {
        return this.results.querySelector<HTMLElement>(PageSelector.CardLink);
    }

    protected click(target: Element, event: MouseEvent): void {
        const link = target.closest<HTMLAnchorElement>(
            [
                PageSelector.Choice,
                PageSelector.Remove,
                PageSelector.Clear,
            ].join(),
        );
        if (!link) {
            return;
        }

        event.preventDefault();
        if (link.matches(PageSelector.Choice)) {
            void this.choose(link);
        } else {
            void this.takeAway(link);
        }
    }

    private async choose(link: HTMLAnchorElement): Promise<void> {
        this.markChoice(link);
        this.filters?.startFrom(
            this.everythingAddress(link),
            link.dataset.minoListChoice,
        );
        if (this.sheet?.contains(link) === true) {
            this.sheet.closeAfterChoice();
            this.showListStart(this.scrolling);
        }
        if (await this.load(this.withWord(link.href), HistoryEntry.Push)) {
            this.showListStart(
                this.stacked.matches ? this.scrolling : 'instant',
            );
        }
    }

    private markChoice(link: HTMLAnchorElement): void {
        const rows = [...this.rows.values()];
        const lists = rows.some((choices) => choices.contains(link))
            ? rows
            : [this.kinds].filter((choices) => choices?.contains(link));
        const before = new Map(this.unchosen);
        for (const choices of lists) {
            if (choices) {
                if (!before.has(choices)) {
                    before.set(choices, choices.values.join());
                }
                choices.mark(choices.valueAfter(link));
            }
        }
        this.unchosen = before;
    }

    private withWord(url: string): string {
        const address = new URL(url);
        const pending = this.pendingAddress;
        const { field, isWaiting, typed } = this.fields;
        if (field && (isWaiting || pending)) {
            const word = isWaiting
                ? typed
                : (pending?.searchParams.get(field.name) ?? '');
            address.searchParams.delete(field.name);
            if (word !== '') {
                address.searchParams.set(field.name, word);
            }
        }

        return address.href;
    }

    private async search(url: URL, field: HTMLInputElement): Promise<void> {
        const address = this.pendingAddress ?? url;
        address.searchParams.delete(PAGE_PARAMETER);
        address.searchParams.delete(field.name);
        if (field.value.trim() !== '') {
            address.searchParams.set(field.name, field.value.trim());
        }
        if (
            (await this.load(address.href, this.entryOfWord(field))) &&
            this.bar?.isSearching === true
        ) {
            this.showListStart('instant');
        }
    }

    private async matchCart(shown: string | undefined): Promise<void> {
        const cart = cartHash();
        if (!this.stacked.matches || shown === cart || this.matched === cart) {
            return;
        }

        this.matched = cart;
        await this.idle();
        const url = new URL(window.location.href);
        url.searchParams.set(CART_PARAMETER, cart);
        const isLoaded = await this.load(url.href, HistoryEntry.None, {
            isStill: true,
        });
        if (!isLoaded && this.matched === cart) {
            this.matched = null;
        }
    }

    private async refresh(): Promise<void> {
        await this.idle();
        if (this.stacked.matches) {
            await this.load(window.location.href, HistoryEntry.None, {
                isStill: true,
            });
        }
    }

    private everythingAddress(link: HTMLAnchorElement): string {
        return (
            this.root.querySelector<HTMLAnchorElement>(PageSelector.Everything)
                ?.href ?? link.href
        );
    }

    private addressWithout(link: HTMLAnchorElement): string {
        const url = this.filters?.addressWithout(
            link.dataset.minoCatalogueRemove ?? '',
        );

        return this.pendingAddress
            ? this.withWord(url ?? link.href)
            : link.href;
    }

    private async takeAway(link: HTMLAnchorElement): Promise<void> {
        const isInWindow = this.filters?.contains(link) === true;
        const isClear = link.matches(PageSelector.Clear);
        if (isClear) {
            this.filters?.startFrom(link.href);
        }
        const url = isClear ? link.href : this.addressWithout(link);
        const isLoaded = await this.load(url, HistoryEntry.Push, {
            keepsTyped: false,
        });
        if (!isLoaded || isInWindow) {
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

    private get listStart(): number {
        return (
            this.list.getBoundingClientRect().top +
            parseFloat(getComputedStyle(this.list).paddingTop)
        );
    }

    private showListStart(behavior: ScrollBehavior): void {
        const header = this.headerBottom;
        const start = this.listStart;
        if (this.stacked.matches || start < header) {
            this.scrollBelowHeader(
                start,
                this.stacked.matches ? STACKED_GAP : HEADER_GAP,
                behavior,
            );
        }
    }

    protected show(next: Document, { keepsTyped }: Visit): void {
        const glide = this.openingGlide();
        const previousPage = currentPage(this.results);
        const results = next.querySelector(PageSelector.Results);
        if (results && this.stacked.matches) {
            showEntered(results);
        }
        this.bag?.update(next);
        this.fields.update(next, keepsTyped);
        this.bar?.update(next);
        this.rows.forEach((choices, selector) => {
            const row = next.querySelector<HTMLElement>(selector);
            if (row) {
                choices.update(row);
            }
        });
        this.showActiveRow(this.scrolling);
        this.showKinds(next);
        this.showPackages(next);
        this.showParts(next);
        this.showActiveKind();
        markPage(this.results, previousPage);
        this.copyText(next, PageSelector.Count);
        this.copyText(next, PageSelector.Chosen);

        this.filters?.update(next);
        glide?.();
    }

    private openingGlide(): (() => void) | null {
        const opening = this.root.querySelector<HTMLElement>(
            PageSelector.Opening,
        );
        if (
            !opening ||
            this.stacked.matches ||
            !this.motion.matches ||
            this.listStart < this.headerBottom
        ) {
            return null;
        }

        const before = opening.getBoundingClientRect().bottom;

        return () => {
            this.glides.forEach((glide) => glide.cancel());
            const distance = before - opening.getBoundingClientRect().bottom;
            this.glides =
                distance === 0 || this.listStart < this.headerBottom
                    ? []
                    : [
                          ...glideEdge(opening, {
                              after: [
                                  this.list,
                                  ...elementsAfter(this.list),
                                  ...this.openingParts(PageSelector.Bag),
                              ],
                              before,
                              beneath: this.list,
                          }),
                          ...this.openingParts(PageSelector.Moment).map(
                              (moment) =>
                                  play(
                                      moment,
                                      [
                                          {
                                              translate: `0 ${String(distance)}px`,
                                          },
                                          { translate: '0 0' },
                                      ],
                                      MOMENT_TIMING,
                                  ),
                          ),
                      ];
        };
    }

    private openingParts(
        selector: PageSelector.Bag | PageSelector.Moment,
    ): HTMLElement[] {
        return [...this.root.querySelectorAll<HTMLElement>(selector)];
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

    private showActiveKind(): void {
        const row = this.root.querySelector<HTMLElement>(PageSelector.Kinds);
        const active = row?.querySelector<HTMLElement>(PageSelector.Active);
        if (!row || !active) {
            return;
        }

        const { left, right } = active.getBoundingClientRect();
        const view = row.getBoundingClientRect();
        const edge = parseFloat(getComputedStyle(row).paddingInlineEnd);
        if (left < view.left + edge || right > view.right - edge) {
            row.scrollLeft +=
                left - view.left - (view.width - (right - left)) / 2;
        }
    }

    private showParts(next: Document): void {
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
            if (other) {
                part.hidden = other.hidden;
            }
        }
        this.kinds ??= this.kindChoices();
    }

    private showKinds(next: Document): void {
        const choices = next.querySelector<HTMLElement>(PageSelector.Kinds);
        const part = next.querySelector('[data-mino-catalogue-part="kinds"]');
        const isSameGroup =
            groupOf(choices) ===
            groupOf(this.root.querySelector(PageSelector.Kinds));
        if (this.kinds && choices && isSameGroup) {
            this.kinds.update(choices);
            part?.remove();
        } else {
            this.kinds = null;
        }
    }

    private showPackages(next: Document): void {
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
        initMovingRows(other);
    }

    private copyText(next: Document, selector: PageSelector): void {
        const others = next.querySelectorAll<HTMLElement>(selector);
        document
            .querySelectorAll<HTMLElement>(selector)
            .forEach((element, order) => {
                const other = others[order];
                if (other) {
                    element.textContent = other.textContent;
                    element.hidden = other.hidden;
                }
            });
    }

    private kindChoices(): ListChoices | null {
        const choices = this.root.querySelector<HTMLElement>(
            PageSelector.Kinds,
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
