import { syncWishlist } from '~/scripts/blocks/wishlist';
import { ListChoices } from '~/scripts/listing/list-choices';
import { currentPage, markPage } from '~/scripts/listing/pager-marker';
import { initMovingRows, pageSpan } from '~/scripts/moving-row';
import {
    emit,
    Ga4Event,
    MOTION_QUERY,
    pushEvent,
    Skeleton,
} from '~/scripts/utils';

enum ResultsSelector {
    Page = '[data-mino-page="search"]',
    Opening = '[data-mino-search-opening]',
    Status = '[data-mino-search-status]',
    Filters = '[data-mino-search-filters]',
    Choices = '[data-mino-list-choices]',
    Choice = '[data-mino-list-choice][href]',
    PagerLink = '[data-mino-list-page][href]',
    Section = '[data-mino-search-section]',
    Title = 'h2',
    CardLink = 'h3 a[href]',
    HeaderBar = '[data-mino-header-bar]',
}

const GROUP_FACET = 'site_type';
const GROUP_PARAMETER = '_site_type';
const TITLE_GAP = 32;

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

function groupIn(address: string): string {
    return new URLSearchParams(address).get(GROUP_PARAMETER) ?? '';
}

export class SearchResults {
    private request: AbortController | null = null;

    private skeleton: Skeleton | null = null;

    private address = window.location.search;

    private readonly filters: HTMLElement | null;

    private readonly choices: ListChoices | null;

    public constructor(private readonly root: HTMLElement) {
        this.filters = root.querySelector<HTMLElement>(ResultsSelector.Filters);
        const choices = this.filters?.querySelector<HTMLElement>(
            ResultsSelector.Choices,
        );
        this.choices = choices ? new ListChoices(choices) : null;
        this.sections().forEach((section) => markPage(section, ''));
        root.addEventListener('click', (event) => this.click(event));
        window.addEventListener('popstate', () => {
            if (window.location.search !== this.address) {
                void this.load(window.location.href);
            }
        });
    }

    private sections(root: ParentNode = this.root): HTMLElement[] {
        return [...root.querySelectorAll<HTMLElement>(ResultsSelector.Section)];
    }

    private click(event: MouseEvent): void {
        const { target } = event;
        if (!(target instanceof Element) || !isPlainClick(event)) {
            return;
        }

        const choice = target.closest<HTMLAnchorElement>(
            ResultsSelector.Choice,
        );
        const page = target.closest<HTMLAnchorElement>(
            ResultsSelector.PagerLink,
        );
        if (choice) {
            event.preventDefault();
            void this.choose(choice);
        } else if (page) {
            event.preventDefault();
            void this.turnTo(page);
        }
    }

    private async choose(choice: HTMLAnchorElement): Promise<void> {
        const group = choice.dataset.minoListChoice ?? '';
        if (!(await this.load(choice.href, true))) {
            return;
        }

        choice.focus({ preventScroll: true });
        if (group !== '') {
            pushEvent(Ga4Event.FilterMenu, {
                facet_name: GROUP_FACET,
                facet_value: group,
            });
        }
    }

    private async turnTo(page: HTMLAnchorElement): Promise<void> {
        const section = page.closest<HTMLElement>(ResultsSelector.Section);
        const before = section ? currentPage(section) : '';
        if (!(await this.load(page.href, true, before))) {
            return;
        }

        const title = this.root.querySelector(ResultsSelector.Title);
        const header =
            document
                .querySelector(ResultsSelector.HeaderBar)
                ?.getBoundingClientRect().bottom ?? 0;
        window.scrollTo({
            behavior: window.matchMedia(MOTION_QUERY).matches
                ? 'smooth'
                : 'instant',
            top:
                (title?.getBoundingClientRect().top ?? 0) +
                window.scrollY -
                header -
                TITLE_GAP,
        });
        this.root
            .querySelector<HTMLElement>(ResultsSelector.CardLink)
            ?.focus({ preventScroll: true });
    }

    private async load(
        url: string,
        isNewEntry = false,
        previousPage = '',
    ): Promise<boolean> {
        this.request?.abort();
        const request = new AbortController();
        this.request = request;
        const changesGroup =
            groupIn(new URL(url).search) !== groupIn(this.address);
        this.skeleton ??= Skeleton.start({
            contents: this.changing(),
            marks: () =>
                changesGroup
                    ? this.root.querySelectorAll(ResultsSelector.Status)
                    : [],
        });
        try {
            const response = await fetch(url, { signal: request.signal });
            const next = response.ok
                ? new DOMParser()
                      .parseFromString(await response.text(), 'text/html')
                      .querySelector<HTMLElement>(ResultsSelector.Page)
                : null;
            if (!next || this.sections(next).length === 0) {
                window.location.assign(url);

                return false;
            }
            await this.skeleton.shown;
            if (request.signal.aborted) {
                return false;
            }
            this.show(next, previousPage);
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
        if (isNewEntry) {
            window.history.pushState(null, '', url);
        }
        this.address = window.location.search;
        emit('mino:results:replaced', {});
        syncWishlist();

        return true;
    }

    private changing(): Element[] {
        return this.sections()
            .flatMap((section) => [...section.children])
            .filter((part) => !part.matches(`nav, ${ResultsSelector.Filters}`));
    }

    private async uncover(): Promise<void> {
        const { skeleton } = this;
        this.skeleton = null;
        await skeleton?.end();
    }

    private show(next: HTMLElement, previousPage: string): void {
        const sections = this.sections(next);
        const nextFilters = next.querySelector<HTMLElement>(
            ResultsSelector.Filters,
        );
        const nextChoices = nextFilters?.querySelector<HTMLElement>(
            ResultsSelector.Choices,
        );
        if (this.filters && nextFilters) {
            nextFilters.replaceWith(this.filters);
        }
        this.sections().forEach((section) => section.remove());
        this.root.querySelector(ResultsSelector.Opening)?.after(...sections);
        if (nextChoices) {
            this.choices?.update(nextChoices);
        }

        const status = this.root.querySelector(ResultsSelector.Status);
        const nextStatus = next.querySelector(ResultsSelector.Status);
        if (status && nextStatus) {
            status.textContent = nextStatus.textContent;
        }

        const moves = window.matchMedia(MOTION_QUERY).matches;
        for (const section of sections) {
            markPage(section, previousPage);
            initMovingRows(section, (track) =>
                moves ? () => pageSpan(track) : null,
            );
        }
    }
}
