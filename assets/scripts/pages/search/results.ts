import { syncWishlist } from '~/scripts/blocks/wishlist';
import { ListChoices } from '~/scripts/listing/list-choices';
import { HistoryEntry, LoadedList } from '~/scripts/listing/loaded-list';
import {
    foreseePage,
    markPage,
    restorePage,
} from '~/scripts/listing/pager-marker';
import { initMovingRows } from '~/scripts/moving-row';
import {
    emit,
    Ga4Event,
    isVisible,
    pushEvent,
    type SkeletonPlace,
} from '~/scripts/utils';

enum ResultsSelector {
    Page = '[data-mino-page="search"]',
    Opening = '[data-mino-search-opening]',
    Status = '[data-mino-search-status]',
    Filters = '[data-mino-search-filters]',
    Choices = '[data-mino-list-choices]',
    Choice = '[data-mino-list-choice][href]',
    Section = '[data-mino-search-section]',
    Title = 'h2',
    Row = '[data-mino-row-track]',
    CardLink = 'h3 a[href]',
}

const GROUP_FACET = 'site_type';
const GROUP_PARAMETER = '_site_type';
const TITLE_GAP = 32;

function groupIn(address: string): string {
    return new URLSearchParams(address).get(GROUP_PARAMETER) ?? '';
}

export class SearchResults extends LoadedList<HTMLElement> {
    private readonly filters: HTMLElement | null;

    private readonly choices: ListChoices | null;

    private group = groupIn(window.location.search);

    public constructor(private readonly root: HTMLElement) {
        super(root);
        this.filters = root.querySelector<HTMLElement>(ResultsSelector.Filters);
        const choices = this.filters?.querySelector<HTMLElement>(
            ResultsSelector.Choices,
        );
        this.choices = choices ? new ListChoices(choices) : null;
        this.sections().forEach((section) => markPage(section, ''));
    }

    protected click(target: Element, event: MouseEvent): void {
        const choice = target.closest<HTMLAnchorElement>(
            ResultsSelector.Choice,
        );
        if (choice) {
            event.preventDefault();
            void this.choose(choice);
        }
    }

    protected read(page: Document): HTMLElement | null {
        const next = page.querySelector<HTMLElement>(ResultsSelector.Page);

        return next && this.sections(next).length > 0 ? next : null;
    }

    protected override foresee(url: URL): void {
        this.choices?.mark(groupIn(url.search));
        this.sections().forEach((section) => foreseePage(section, url));
    }

    protected waiting(url: string): SkeletonPlace {
        const changesGroup = groupIn(new URL(url).search) !== this.group;

        return {
            contents: this.sections()
                .flatMap((section) => [...section.children])
                .filter(
                    (part) =>
                        !part.matches(
                            `nav, ${ResultsSelector.Filters}, ${ResultsSelector.Title}`,
                        ),
                )
                .flatMap((part) =>
                    part.querySelector(ResultsSelector.Title)
                        ? [...part.querySelectorAll(ResultsSelector.Row)]
                        : [part],
                ),
            marks: () =>
                changesGroup
                    ? this.root.querySelectorAll(ResultsSelector.Status)
                    : [],
        };
    }

    protected override failed(): void {
        this.sections().forEach((section) => restorePage(section));
    }

    protected override loaded(): void {
        this.group = groupIn(window.location.search);
        emit('mino:results:replaced', {});
        syncWishlist();
    }

    protected showStart(): void {
        const title = this.root.querySelector(ResultsSelector.Title);
        this.scrollBelowHeader(
            title?.getBoundingClientRect().top ?? 0,
            TITLE_GAP,
        );
    }

    protected firstLink(): HTMLElement | null {
        return (
            [
                ...this.root.querySelectorAll<HTMLElement>(
                    ResultsSelector.CardLink,
                ),
            ].find(isVisible) ?? null
        );
    }

    protected show(next: HTMLElement): void {
        const sections = this.sections(next);
        sections.forEach((section) => this.keepTogether(section));
        const nextFilters = next.querySelector<HTMLElement>(
            ResultsSelector.Filters,
        );
        const nextChoices = nextFilters?.querySelector<HTMLElement>(
            ResultsSelector.Choices,
        );
        const row = this.filters?.querySelector(ResultsSelector.Choices);
        const rowPosition = row?.scrollLeft ?? 0;
        if (this.filters && nextFilters) {
            nextFilters.replaceWith(this.filters);
        }
        this.sections().forEach((section) => section.remove());
        this.root.querySelector(ResultsSelector.Opening)?.after(...sections);
        row?.scrollTo({ behavior: 'instant', left: rowPosition });
        if (nextChoices) {
            this.choices?.update(nextChoices);
        }

        const status = this.root.querySelector(ResultsSelector.Status);
        const nextStatus = next.querySelector(ResultsSelector.Status);
        if (status && nextStatus) {
            status.textContent = nextStatus.textContent;
        }

        for (const section of sections) {
            markPage(section, '');
            initMovingRows(section);
        }
    }

    private sections(root: ParentNode = this.root): HTMLElement[] {
        return [...root.querySelectorAll<HTMLElement>(ResultsSelector.Section)];
    }

    private async choose(choice: HTMLAnchorElement): Promise<void> {
        const group = choice.dataset.minoListChoice ?? '';
        if (!(await this.load(choice.href, HistoryEntry.Push))) {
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
}
