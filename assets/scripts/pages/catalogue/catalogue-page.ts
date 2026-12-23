import { syncWishlist } from '~/scripts/blocks/wishlist';
import { ListChoices } from '~/scripts/listing/list-choices';
import { currentPage, markPage } from '~/scripts/listing/pager-marker';
import { initMovingRows, pageSpan } from '~/scripts/moving-row';
import { heldRowSpan } from '~/scripts/pages/held-section';
import {
    emit,
    Ga4Event,
    MOTION_QUERY,
    pushEvent,
    Skeleton,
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
    Entrance = '[data-mino-enter]',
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
const STACKED_GAP = 14;
const CART_COOKIE = 'woocommerce_cart_hash=';
const CART_PARAMETER = '_cart';
const STACKED_QUERY = '(max-width: 1000px)';
const WORD_PROPERTY = '--longest-word';
const SIDE_MARKER = {
    marked: 'mino-side-list__rows--marked',
    marker: 'mino-side-list__marker',
    moving: 'mino-side-list__marker--moving',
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

function groupOf(choices: Element | null): string {
    return (
        choices?.querySelector<HTMLElement>(PageSelector.Choice)?.dataset
            .minoListChoice ?? ''
    );
}

function cartInBrowser(): string {
    return (
        document.cookie
            .split('; ')
            .find((cookie) => cookie.startsWith(CART_COOKIE))
            ?.slice(CART_COOKIE.length) ?? ''
    );
}

export class CataloguePage {
    private readonly motion = window.matchMedia(MOTION_QUERY);

    private readonly stacked = window.matchMedia(STACKED_QUERY);

    private readonly bar: CatalogueBar | null;

    private readonly sheet: CategorySheet | null;

    private readonly bag: OrderBag | null;

    private readonly fields: SearchFields;

    private readonly filters: FilterWindow | null;

    private readonly rows: ReadonlyMap<PageSelector, ListChoices>;

    private kinds: ListChoices | null;

    private request: AbortController | null = null;

    private skeleton: Skeleton | null = null;

    private unchosen: HTMLElement | null = null;

    private matched: string | null = null;

    private address = currentAddress();

    private chosen: ReadonlyMap<string, string>;

    private term: string;

    private constructor(
        private readonly root: HTMLElement,
        private readonly list: HTMLElement,
        private readonly results: HTMLElement,
    ) {
        this.sheet = CategorySheet.mount();
        this.bar = CatalogueBar.mount({
            cleared: (search) => this.fields.send(search),
            opened: () => this.showListStart(this.scrolling),
        });
        this.bag = OrderBag.mount(root);
        this.fields = new SearchFields((url) => void this.search(url));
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
        window.addEventListener('pageshow', ({ persisted }) => {
            if (persisted) {
                void this.refresh();
            }
        });
        document.addEventListener('click', (event) => this.click(event));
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

    private get scrolling(): ScrollBehavior {
        return this.motion.matches ? 'smooth' : 'instant';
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
            void this.choose(link);
        } else {
            void this.takeAway(link);
        }
    }

    private async choose(link: HTMLAnchorElement): Promise<void> {
        if (this.sheet?.contains(link) === true) {
            this.markChoice(link);
            this.sheet.closeAfterChoice();
            this.showListStart(this.scrolling);
        }
        if (await this.load(link.href, HistoryEntry.Push)) {
            this.showListStart(
                this.stacked.matches ? this.scrolling : 'instant',
            );
        }
    }

    private markChoice(link: HTMLAnchorElement): void {
        const rows = link.closest<HTMLElement>(PageSelector.SheetRows);
        const next = rows?.cloneNode(true);
        const unchosen = rows?.cloneNode(true);
        if (
            !(next instanceof HTMLElement) ||
            !(unchosen instanceof HTMLElement)
        ) {
            return;
        }

        this.unchosen = unchosen;
        next.querySelectorAll<HTMLElement>(PageSelector.Choice).forEach(
            (choice) => {
                choice.toggleAttribute('aria-current', false);
                if (
                    choice.dataset.minoListChoice ===
                    link.dataset.minoListChoice
                ) {
                    choice.setAttribute('aria-current', 'true');
                }
            },
        );
        this.rows.get(PageSelector.SheetRows)?.update(next);
    }

    private async search(url: string): Promise<void> {
        if (
            (await this.load(url, HistoryEntry.Replace)) &&
            this.bar?.isSearching === true
        ) {
            this.showListStart('instant');
        }
    }

    private async matchCart(shown: string | undefined): Promise<void> {
        const cart = cartInBrowser();
        if (!this.stacked.matches || shown === cart || this.matched === cart) {
            return;
        }

        this.matched = cart;
        const url = new URL(window.location.href);
        url.searchParams.set(CART_PARAMETER, cart);
        await this.load(url.href, HistoryEntry.None, true);
    }

    private async refresh(): Promise<void> {
        if (this.stacked.matches) {
            await this.load(window.location.href, HistoryEntry.None, true);
        }
    }

    private async turnTo(url: string): Promise<void> {
        if (!(await this.load(url, HistoryEntry.Push))) {
            return;
        }

        this.showListStart(this.scrolling);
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
        const header =
            document
                .querySelector(PageSelector.HeaderBar)
                ?.getBoundingClientRect().bottom ?? 0;
        const start =
            this.list.getBoundingClientRect().top +
            parseFloat(getComputedStyle(this.list).paddingTop);
        if (this.stacked.matches || start < header) {
            const gap = this.stacked.matches ? STACKED_GAP : HEADER_GAP;
            window.scrollTo({
                behavior,
                top: window.scrollY + start - header - gap,
            });
        }
    }

    private cover(): void {
        this.skeleton ??= Skeleton.start({
            contents: [this.results],
            marks: () =>
                document.querySelectorAll(
                    `${PageSelector.Count}, ${PageSelector.FiltersCount}`,
                ),
        });
    }

    private restore(): void {
        this.root.removeAttribute('aria-busy');
        this.filters?.restore();
        if (this.unchosen) {
            this.rows.get(PageSelector.SheetRows)?.update(this.unchosen);
        }
        emit('mino:toast', {
            message: window.MinoData.i18n.error,
            type: 'error',
        });
    }

    private async uncover(): Promise<void> {
        const { skeleton } = this;
        this.skeleton = null;
        await skeleton?.end();
    }

    private async load(
        url: string,
        entry: HistoryEntry,
        isStill = false,
    ): Promise<boolean> {
        this.fields.stopWaiting();
        this.request?.abort();
        const request = new AbortController();
        this.request = request;
        let shownCart: string | undefined;
        this.root.setAttribute('aria-busy', 'true');
        if (!isStill) {
            this.cover();
        }
        try {
            const response = await fetch(url, { signal: request.signal });
            const next = response.ok
                ? new DOMParser().parseFromString(
                      await response.text(),
                      'text/html',
                  )
                : null;
            if (!next?.querySelector(PageSelector.Page)) {
                window.location.assign(url);

                return false;
            }

            await this.skeleton?.shown;
            if (request.signal.aborted) {
                return false;
            }

            if (entry === HistoryEntry.Push) {
                window.history.pushState(null, '', response.url);
            } else if (entry === HistoryEntry.Replace) {
                window.history.replaceState(null, '', response.url);
            }
            this.address = currentAddress();
            document.title = next.title;
            if (isStill) {
                next.querySelectorAll<HTMLElement>(
                    PageSelector.Entrance,
                ).forEach((element) => {
                    element.dataset.minoEntered = 'shown';
                });
            }
            this.show(next, entry === HistoryEntry.Replace);
            shownCart = next.querySelector<HTMLElement>(PageSelector.Page)
                ?.dataset.minoCartHash;
        } catch (error) {
            if (!isAborted(error)) {
                await this.uncover();
                this.restore();
            }

            return false;
        }

        this.unchosen = null;
        void this.uncover();
        this.root.removeAttribute('aria-busy');
        emit('mino:results:replaced', {});
        syncWishlist();
        this.report();
        void this.matchCart(shownCart);

        return true;
    }

    private show(next: Document, keepsTyped: boolean): void {
        const previousPage = currentPage(this.results);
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

    private showActiveKind(): void {
        const row = this.root.querySelector<HTMLElement>(PageSelector.Kinds);
        const active = row?.querySelector<HTMLElement>(PageSelector.Active);
        if (!row || !active) {
            return;
        }

        const { left, right } = active.getBoundingClientRect();
        const view = row.getBoundingClientRect();
        if (left < view.left || right > view.right) {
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
        const moves = this.motion.matches;
        initMovingRows(other, (track) =>
            moves ? (heldRowSpan(track) ?? (() => pageSpan(track))) : null,
        );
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
