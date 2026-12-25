import { LETTERS_PROPERTY } from '~/scripts/components/search-field';
import {
    type AlgoliaConfig,
    algoliaConfig,
    clientFor,
    insightsFor,
} from '~/scripts/search/algolia';
import {
    emit,
    isVisible,
    keyboardHeight,
    MOTION_QUERY,
    on,
    Skeleton,
    unbroken,
} from '~/scripts/utils';

enum SearchSuggestionsSelector {
    Field = '[data-mino-search-suggestions]',
    Input = '[data-mino-search-field-input]',
    Panel = '[data-mino-search-suggestions-panel]',
    List = '[data-mino-search-suggestions-list]',
    GroupTemplate = '[data-mino-search-suggestions-group]',
    GroupTitle = '[data-mino-search-suggestions-group-title]',
    ItemTemplate = '[data-mino-search-suggestions-item]',
    Option = '[data-mino-search-suggestions-option]',
    HeaderPanel = '[data-mino-header-bar-panel]',
    PrefetchTrigger = '[data-mino-search-prefetch]',
    Media = '[data-mino-search-suggestions-media]',
    Image = '[data-mino-search-suggestions-image]',
    Title = '[data-mino-search-suggestions-title]',
    Excerpt = '[data-mino-search-suggestions-excerpt]',
    Price = '[data-mino-search-suggestions-price]',
    EmptyTemplate = '[data-mino-search-suggestions-empty]',
    AllTemplate = '[data-mino-search-suggestions-all]',
}

enum SearchSuggestionsKey {
    ArrowDown = 'ArrowDown',
    ArrowUp = 'ArrowUp',
    Enter = 'Enter',
    Escape = 'Escape',
}

const ACTIVE_CLASS = 'is-active';
const STEERED_CLASS = 'is-steered';
const SEARCHABLE = /[\p{L}\p{N}]/u;
const DEBOUNCE_MS = 200;
const LOADING_DELAY_MS = 150;
const NO_PICTURE =
    'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg"/%3E';
const WAITING_NAMES = [16, 11, 19, 13];
const WAITING_ROW_ATTRIBUTE = 'data-mino-search-suggestions-option';
const HITS_PER_PAGE = 8;
const MOBILE_QUERY = '(max-width: 47.99875em)';
const PRODUCTS_GROUP = 'products';
const HIGHLIGHT_TAG = 'EM';
const CUT_PROPERTY = '--list-cut';
const RETRIEVED_ATTRIBUTES = [
    'title',
    'group',
    'groupTitle',
    'excerpt',
    'url',
    'image',
];

interface SuggestionHit {
    objectId: string;
    title: string;
    highlightedTitle: string | null;
    group: string;
    groupTitle: string;
    excerpt: string;
    url: string;
    image: string | null;
    position: number;
}

interface SuggestionResult {
    hits: SuggestionHit[];
    queryId: string | null;
}

const fieldsByInputId = new Map<string, SearchSuggestions>();

function stringField(record: object, key: string): string | null {
    const value: unknown = Reflect.get(record, key);

    return typeof value === 'string' ? value : null;
}

function pricesFor(field: HTMLElement): Map<string, string> {
    const prices = new Map<string, string>();
    const json = field.dataset.minoSearchSuggestionsPrices;
    const parsed: unknown = json === undefined ? null : JSON.parse(json);
    if (typeof parsed !== 'object' || parsed === null) {
        return prices;
    }

    for (const [productId, price] of Object.entries(parsed)) {
        if (typeof price === 'string') {
            prices.set(productId, price);
        }
    }

    return prices;
}

function highlightedTitle(record: object): string | null {
    const highlight: unknown = Reflect.get(record, '_highlightResult');
    if (typeof highlight !== 'object' || highlight === null) {
        return null;
    }

    const title: unknown = Reflect.get(highlight, 'title');

    return typeof title === 'object' && title !== null
        ? stringField(title, 'value')
        : null;
}

function toHit(raw: unknown, index: number): SuggestionHit | null {
    if (typeof raw !== 'object' || raw === null) {
        return null;
    }

    const objectId = stringField(raw, 'objectID');
    const title = stringField(raw, 'title');
    const url = stringField(raw, 'url');
    if (objectId === null || title === null || url === null) {
        return null;
    }

    return {
        objectId,
        title,
        highlightedTitle: highlightedTitle(raw),
        group: stringField(raw, 'group') ?? '',
        groupTitle: stringField(raw, 'groupTitle') ?? '',
        excerpt: stringField(raw, 'excerpt') ?? '',
        url,
        image: stringField(raw, 'image'),
        position: index + 1,
    };
}

function appendHighlighted(container: HTMLElement, highlighted: string): void {
    const parsed = new DOMParser().parseFromString(highlighted, 'text/html');

    for (const node of Array.from(parsed.body.childNodes)) {
        if (node instanceof Element && node.tagName === HIGHLIGHT_TAG) {
            const mark = document.createElement('mark');
            mark.textContent = node.textContent;
            container.append(mark);
        } else {
            container.append(document.createTextNode(node.textContent ?? ''));
        }
    }
}

class SearchSuggestions {
    private debounceTimer: number | undefined;

    private loadingTimer: number | undefined;

    private skeleton: Skeleton | null = null;

    private latestRequest = 0;

    private activeIndex = -1;

    private queryId: string | null = null;

    private shownQuery: string | null = null;

    private prefetched = false;

    private allLink: HTMLAnchorElement | null = null;

    private readonly scroller: HTMLElement;

    private readonly contained: boolean;

    private readonly whenTyped: boolean;

    private readonly hitsPerPage: number;

    private readonly prices: Map<string, string>;

    private readonly favourites: readonly string[];

    public constructor(
        private readonly field: HTMLElement,
        private readonly input: HTMLInputElement,
        private readonly panel: HTMLElement,
        private readonly list: HTMLElement,
        private readonly config: AlgoliaConfig,
    ) {
        this.contained =
            field.dataset.minoSearchSuggestionsContained !== undefined;
        this.scroller = this.contained
            ? (field.closest<HTMLElement>(
                  SearchSuggestionsSelector.HeaderPanel,
              ) ?? list)
            : list;
        this.whenTyped =
            field.dataset.minoSearchSuggestionsWhenTyped !== undefined;
        this.hitsPerPage = Number(
            field.dataset.minoSearchSuggestionsLimit ?? HITS_PER_PAGE,
        );
        this.prices = pricesFor(field);
        this.favourites =
            field.dataset.minoSearchSuggestionsFavourites
                ?.split(' ')
                .filter((id) => id !== '') ?? [];
        input.addEventListener('focus', () => {
            this.focused();
        });
        input.addEventListener('input', () => {
            this.typed();
        });
        input.addEventListener('keydown', (event) => {
            this.handleKey(event);
        });
        list.addEventListener('click', (event) => {
            const option =
                event.target instanceof Element
                    ? event.target.closest<HTMLAnchorElement>(
                          SearchSuggestionsSelector.Option,
                      )
                    : null;
            if (option) {
                this.trackClick(option);
            }
        });
        list.addEventListener('pointermove', () => {
            this.releaseOptions();
        });
        field.addEventListener('focusout', (event) => {
            const next = event.relatedTarget;
            if (
                !this.contained &&
                next instanceof Node &&
                !this.field.contains(next)
            ) {
                this.close();
            }
        });
        window.addEventListener('pageshow', ({ persisted }) => {
            if (persisted && !this.contained) {
                this.close();
            }
        });
        document.addEventListener('pointerdown', (event) => {
            if (
                !this.contained &&
                (!(event.target instanceof Node) ||
                    !this.field.contains(event.target))
            ) {
                this.close();
            }
        });
        const fit = (): void => this.fitRows();
        window.addEventListener('resize', fit);
        window.visualViewport?.addEventListener('resize', fit);
        if (document.activeElement === input) {
            this.catchUp();
        }
    }

    public prefetch(): void {
        if (this.prefetched) {
            return;
        }

        this.prefetched = true;
        this.search('').catch((error: unknown) => {
            console.error('[Mino Search] Suggestions prefetch failed', error);
        });
    }

    private catchUp(): void {
        if (this.input.value === this.input.defaultValue) {
            this.focused();
        } else {
            this.typed();
            this.revealField();
        }
    }

    private focused(): void {
        this.releaseOptions();
        const isStale =
            this.panel.hidden || this.shownQuery !== this.input.value.trim();
        if (isStale && !this.whenTyped) {
            void this.fetch(this.input.value);
        }
        this.revealField();
    }

    private typed(): void {
        window.clearTimeout(this.debounceTimer);
        this.latestRequest++;
        if (this.whenTyped && this.input.value.trim() === '') {
            this.close();
            this.announce([], '');

            return;
        }
        this.coverOptions();
        this.debounceTimer = window.setTimeout(() => {
            void this.fetch(this.input.value);
        }, DEBOUNCE_MS);
    }

    private async fetch(query: string): Promise<void> {
        const request = ++this.latestRequest;
        this.coverOptions();
        window.clearTimeout(this.loadingTimer);
        this.loadingTimer = window.setTimeout(
            () => this.renderWaiting(),
            LOADING_DELAY_MS,
        );

        try {
            const result = await this.search(query.trim());
            await this.skeleton?.shown;
            if (request !== this.latestRequest) {
                return;
            }

            this.queryId = result.queryId;
            this.render(result.hits, query.trim());
            this.uncover();
            emit('mino:search:performed', { term: query.trim() });
            this.announce(result.hits, query.trim());
            const insights = await insightsFor(this.config);
            insights?.viewed(
                this.config.indexName,
                result.hits.map((hit) => hit.objectId),
            );
        } catch (error) {
            console.error('[Mino Search] Suggestions request failed', error);
            if (request === this.latestRequest) {
                this.close();
            }
        }
    }

    private announce(hits: readonly SuggestionHit[], term: string): void {
        emit('mino:search:suggested', {
            field: this.field,
            term,
            productIds: hits
                .filter(({ group }) => group === PRODUCTS_GROUP)
                .map(({ objectId }) => objectId),
            found: hits.length,
        });
    }

    private coverOptions(): void {
        if (!this.panel.hidden) {
            this.skeleton ??= Skeleton.start({ contents: [this.list] });
        }
    }

    private uncover(): void {
        window.clearTimeout(this.loadingTimer);
        void this.skeleton?.end();
        this.skeleton = null;
    }

    private renderWaiting(): void {
        const template = this.template(SearchSuggestionsSelector.ItemTemplate);
        if (this.skeleton || !template) {
            return;
        }

        const rows = document.createElement('div');
        rows.inert = true;
        rows.setAttribute('aria-hidden', 'true');
        for (const length of WAITING_NAMES) {
            const row = document.importNode(template.content, true);
            const option = row.querySelector(SearchSuggestionsSelector.Option);
            option?.removeAttribute(WAITING_ROW_ATTRIBUTE);
            option?.removeAttribute('role');
            row.querySelector(SearchSuggestionsSelector.Image)?.setAttribute(
                'src',
                NO_PICTURE,
            );
            row.querySelector(SearchSuggestionsSelector.Excerpt)?.remove();
            row.querySelector(SearchSuggestionsSelector.Price)?.remove();
            const name = row.querySelector(SearchSuggestionsSelector.Title);
            if (name) {
                name.textContent = 'n'.repeat(length);
            }
            rows.append(row);
        }
        this.list.replaceChildren(rows);
        this.panel.hidden = false;
        this.coverOptions();
    }

    private async search(query: string): Promise<SuggestionResult> {
        if (query !== '' && !SEARCHABLE.test(query)) {
            return { hits: [], queryId: null };
        }

        const [client, insights] = await Promise.all([
            clientFor(this.config),
            insightsFor(this.config),
        ]);
        const favourites = query === '' ? this.favourites : [];
        const userToken = insights?.userToken();
        const response = await client.search({
            requests: [
                {
                    indexName: this.config.indexName,
                    query,
                    hitsPerPage: this.hitsPerPage,
                    attributesToRetrieve: RETRIEVED_ATTRIBUTES,
                    attributesToHighlight: ['title'],
                    clickAnalytics: true,
                    ...(favourites.length === 0
                        ? {}
                        : {
                              filters: favourites
                                  .map((id) => `objectID:${id}`)
                                  .join(' OR '),
                          }),
                    ...(userToken === undefined ? {} : { userToken }),
                },
            ],
        });
        const first = response.results[0];
        if (first === undefined || !('hits' in first)) {
            return { hits: [], queryId: null };
        }

        const rawHits: readonly unknown[] = first.hits;
        const hits = rawHits
            .map((hit, index) => toHit(hit, index))
            .filter((hit): hit is SuggestionHit => hit !== null)
            .sort(
                (first, second) =>
                    favourites.indexOf(first.objectId) -
                    favourites.indexOf(second.objectId),
            );

        return { hits, queryId: first.queryID ?? null };
    }

    private render(hits: readonly SuggestionHit[], query: string): void {
        this.list.replaceChildren();
        this.allLink = null;
        this.activeIndex = -1;
        this.shownQuery = query;
        this.input.removeAttribute('aria-activedescendant');

        if (hits.length === 0) {
            this.appendTemplate(SearchSuggestionsSelector.EmptyTemplate);
        } else {
            this.renderGroups(hits, query);
        }

        if (query !== '' && hits.length > 0) {
            this.renderAllLink(query);
        }

        this.panel.hidden = false;
        this.input.setAttribute('aria-expanded', String(hits.length > 0));
        this.scroller.scrollTop = 0;
        this.fitRows();
    }

    private fitRows(): void {
        if (!isVisible(this.list)) {
            return;
        }

        this.scroller.style.removeProperty(CUT_PROPERTY);
        const { clientHeight, scrollHeight } = this.scroller;
        if (keyboardHeight() > 0 || scrollHeight <= clientHeight) {
            return;
        }

        const end = Math.min(
            this.scroller.getBoundingClientRect().bottom,
            this.allLink?.getBoundingClientRect().top ?? Infinity,
        );
        const cut = end - this.beforeLoneTitle(this.atRow(end));
        if (cut > 0) {
            this.scroller.style.setProperty(
                CUT_PROPERTY,
                `${String(Math.ceil(cut))}px`,
            );
        }
    }

    private atRow(end: number): number {
        const [first, ...others] = this.options();
        const row = others.find((option) => {
            const { bottom, top } = option.getBoundingClientRect();

            return top < end && bottom > end;
        });
        if (!first || !row) {
            return end;
        }

        const { height, top } = row.getBoundingClientRect();
        const shown = end - top;
        const isWhole =
            shown >= height - parseFloat(getComputedStyle(row).paddingBottom);
        if (isWhole || top === first.getBoundingClientRect().top) {
            return end;
        }

        return shown >= height / 2 ? top + height / 2 : top;
    }

    private beforeLoneTitle(end: number): number {
        const rows = this.options()
            .map((option) => option.getBoundingClientRect().top)
            .filter((top) => top < end);
        const lone = [
            ...this.list.querySelectorAll(SearchSuggestionsSelector.GroupTitle),
        ]
            .map((title) => title.getBoundingClientRect().top)
            .find((top) => top < end && top > Math.max(...rows));

        return rows.length > 0 && lone !== undefined ? lone : end;
    }

    private renderGroups(hits: readonly SuggestionHit[], query: string): void {
        const groupTemplate = this.template(
            SearchSuggestionsSelector.GroupTemplate,
        );
        const itemTemplate = this.template(
            SearchSuggestionsSelector.ItemTemplate,
        );
        if (!groupTemplate || !itemTemplate) {
            return;
        }

        const named = hits.find(
            ({ title }) => title.toLowerCase() === query.toLowerCase(),
        );
        const groups = new Map<string, SuggestionHit[]>(
            named ? [[named.group, []]] : [],
        );
        for (const hit of hits) {
            groups.set(hit.group, [...(groups.get(hit.group) ?? []), hit]);
        }

        let optionIndex = 0;
        for (const [group, groupHits] of groups) {
            const groupFragment = groupTemplate.content.cloneNode(true);
            if (!(groupFragment instanceof DocumentFragment)) {
                continue;
            }

            const groupElement = groupFragment.firstElementChild;
            const title = groupFragment.querySelector(
                SearchSuggestionsSelector.GroupTitle,
            );
            if (!(groupElement instanceof HTMLElement) || !title) {
                continue;
            }

            title.textContent = groupHits[0]?.groupTitle ?? group;
            groupElement.setAttribute('aria-label', title.textContent);

            for (const hit of groupHits) {
                const option = this.option(itemTemplate, hit, optionIndex);
                if (option) {
                    groupElement.append(option);
                    optionIndex++;
                }
            }

            this.list.append(groupFragment);
        }
    }

    private option(
        template: HTMLTemplateElement,
        hit: SuggestionHit,
        index: number,
    ): HTMLAnchorElement | null {
        const fragment = template.content.cloneNode(true);
        if (!(fragment instanceof DocumentFragment)) {
            return null;
        }

        const option = fragment.querySelector<HTMLAnchorElement>(
            SearchSuggestionsSelector.Option,
        );
        if (!option) {
            return null;
        }

        option.href = hit.url;
        option.id = `${this.list.id}-option-${index}`;
        option.dataset.minoSearchSuggestionsObjectId = hit.objectId;
        option.dataset.minoSearchSuggestionsPosition = String(hit.position);
        option.dataset.minoSearchSuggestionsGroup = hit.group;

        const title = option.querySelector<HTMLElement>(
            SearchSuggestionsSelector.Title,
        );
        option.style.setProperty(LETTERS_PROPERTY, String(hit.title.length));
        if (title && hit.highlightedTitle !== null) {
            appendHighlighted(title, unbroken(hit.highlightedTitle));
        } else if (title) {
            title.textContent = unbroken(hit.title);
        }

        const excerpt = option.querySelector<HTMLElement>(
            SearchSuggestionsSelector.Excerpt,
        );
        if (excerpt && hit.excerpt !== '') {
            excerpt.textContent = hit.excerpt;
        } else {
            excerpt?.remove();
        }

        const image = option.querySelector<HTMLImageElement>(
            SearchSuggestionsSelector.Image,
        );
        if (image && hit.image !== null) {
            image.src = hit.image;
        } else {
            option.querySelector(SearchSuggestionsSelector.Media)?.remove();
        }

        const label = option.querySelector<HTMLElement>(
            SearchSuggestionsSelector.Price,
        );
        const price = this.prices.get(hit.objectId);
        if (label && price !== undefined) {
            label.textContent = price;
        } else {
            label?.remove();
        }

        return option;
    }

    private renderAllLink(query: string): void {
        const link = this.appendTemplate(SearchSuggestionsSelector.AllTemplate);
        const form = this.input.form;
        if (!(link instanceof HTMLAnchorElement) || !form) {
            return;
        }

        const url = new URL(form.action);
        url.searchParams.set(this.input.name, query);
        link.href = url.toString();
        this.allLink = link;
    }

    private appendTemplate(selector: string): Element | null {
        const fragment = this.template(selector)?.content.cloneNode(true);
        if (!(fragment instanceof DocumentFragment)) {
            return null;
        }

        const element = fragment.firstElementChild;
        this.list.append(fragment);

        return element;
    }

    private template(selector: string): HTMLTemplateElement | null {
        return this.field.querySelector<HTMLTemplateElement>(selector);
    }

    private options(): HTMLAnchorElement[] {
        return Array.from(
            this.list.querySelectorAll<HTMLAnchorElement>(
                SearchSuggestionsSelector.Option,
            ),
        );
    }

    private handleKey(event: KeyboardEvent): void {
        const options = this.panel.hidden ? [] : this.options();

        switch (event.key) {
            case SearchSuggestionsKey.ArrowDown:
            case SearchSuggestionsKey.ArrowUp: {
                if (options.length === 0) {
                    this.reopen(event);

                    return;
                }

                event.preventDefault();
                this.list.classList.add(STEERED_CLASS);
                const step =
                    event.key === SearchSuggestionsKey.ArrowDown ? 1 : -1;
                this.activate(
                    options,
                    this.activeIndex < 0 && step < 0
                        ? options.length - 1
                        : (this.activeIndex + step + options.length) %
                              options.length,
                );

                return;
            }
            case SearchSuggestionsKey.Enter: {
                const active = options[this.activeIndex];
                if (active) {
                    event.preventDefault();
                    this.trackClick(active);
                    window.location.assign(active.href);
                }

                return;
            }
            case SearchSuggestionsKey.Escape:
                if (!this.contained && !this.panel.hidden) {
                    event.stopPropagation();
                    if (this.whenTyped) {
                        event.preventDefault();
                    }
                    this.close();
                }

                return;
            default:
                return;
        }
    }

    private reopen(event: KeyboardEvent): void {
        if (
            this.whenTyped &&
            this.panel.hidden &&
            this.input.value.trim() !== ''
        ) {
            event.preventDefault();
            void this.fetch(this.input.value);
        }
    }

    private activate(
        options: readonly HTMLAnchorElement[],
        index: number,
    ): void {
        options.forEach((option, optionIndex) => {
            const active = optionIndex === index;
            option.classList.toggle(ACTIVE_CLASS, active);
            option.setAttribute('aria-selected', String(active));
            if (active) {
                this.scrollOption(option);
                this.input.setAttribute('aria-activedescendant', option.id);
            }
        });
        this.activeIndex = index;
    }

    private releaseOptions(): void {
        this.list.classList.remove(STEERED_CLASS);
        if (this.activeIndex < 0) {
            return;
        }

        const active = this.options()[this.activeIndex];
        active?.classList.remove(ACTIVE_CLASS);
        active?.setAttribute('aria-selected', 'false');
        this.activeIndex = -1;
        this.input.removeAttribute('aria-activedescendant');
    }

    private revealField(): void {
        if (this.contained || !window.matchMedia(MOBILE_QUERY).matches) {
            return;
        }

        this.field.scrollIntoView({
            behavior: window.matchMedia(MOTION_QUERY).matches
                ? 'smooth'
                : 'instant',
            block: 'start',
        });
    }

    private scrollOption(option: HTMLAnchorElement): void {
        if (this.contained) {
            option.scrollIntoView({ behavior: 'instant', block: 'nearest' });

            return;
        }

        const bounds = option.getBoundingClientRect();
        const top = this.list.getBoundingClientRect().top + this.list.clientTop;
        const bottom = top + this.list.clientHeight;

        if (bounds.top < top) {
            this.list.scrollTop += bounds.top - top;
        } else {
            const covered =
                bounds.bottom +
                parseFloat(getComputedStyle(option).scrollMarginBottom) -
                bottom;
            this.list.scrollTop += Math.max(0, covered);
        }
    }

    private trackClick(option: HTMLAnchorElement): void {
        const objectId = option.dataset.minoSearchSuggestionsObjectId;
        if (objectId === undefined) {
            return;
        }

        const click = {
            indexName: this.config.indexName,
            objectId,
            position: Number(option.dataset.minoSearchSuggestionsPosition ?? 1),
            queryId: this.queryId,
            attributable:
                option.dataset.minoSearchSuggestionsGroup === PRODUCTS_GROUP,
        };
        void insightsFor(this.config).then((insights) =>
            insights?.clicked(click),
        );
    }

    private close(): void {
        window.clearTimeout(this.debounceTimer);
        this.uncover();
        this.latestRequest++;
        this.activeIndex = -1;
        this.panel.hidden = true;
        this.input.setAttribute('aria-expanded', 'false');
        this.input.removeAttribute('aria-activedescendant');
    }
}

function configFor(field: HTMLElement): AlgoliaConfig | null {
    const {
        minoSearchSuggestionsAppId: appId,
        minoSearchSuggestionsApiKey: apiKey,
        minoSearchSuggestionsIndex: indexName,
    } = field.dataset;

    return algoliaConfig(appId, apiKey, indexName);
}

export function initSearchSuggestions(): void {
    for (const field of document.querySelectorAll<HTMLElement>(
        SearchSuggestionsSelector.Field,
    )) {
        const input = field.querySelector<HTMLInputElement>(
            SearchSuggestionsSelector.Input,
        );
        const panel = field.querySelector<HTMLElement>(
            SearchSuggestionsSelector.Panel,
        );
        const list = field.querySelector<HTMLElement>(
            SearchSuggestionsSelector.List,
        );
        const config = configFor(field);
        if (
            input &&
            panel &&
            list &&
            config &&
            !fieldsByInputId.has(input.id)
        ) {
            fieldsByInputId.set(
                input.id,
                new SearchSuggestions(field, input, panel, list, config),
            );
        }
    }
}

export function prefetchSuggestions(target: Element): void {
    const inputId =
        target.closest<HTMLElement>(SearchSuggestionsSelector.PrefetchTrigger)
            ?.dataset.minoSearchPrefetch ??
        target
            .closest(SearchSuggestionsSelector.Field)
            ?.querySelector(SearchSuggestionsSelector.Input)?.id;
    if (inputId !== undefined) {
        fieldsByInputId.get(inputId)?.prefetch();
    }
}
