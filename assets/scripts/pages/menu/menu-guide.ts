import type { ActiveMarkerClasses } from '~/scripts/components/active-marker';

import { AddressChange, changeAddress, MOTION_QUERY } from '~/scripts/utils';

import type { DishList } from './dish-list';

import { GuideRow } from './guide-row';

enum GuideSelector {
    Card = '[data-mino-menu-card]',
    Links = '[data-mino-menu-links]',
    Side = '[data-mino-menu-side]',
    SideRows = '[data-mino-side-list]',
    Title = 'h2',
    IndexOpener = '[data-mino-menu-index-open]',
    LeavingIndex = '[data-mino-menu-index][open]',
}

const LEAVING_CLASS = 'mino-menu-guide--leaving';
const STUCK_CLASS = 'mino-menu-guide--stuck';
const MARKER_CLASSES: ActiveMarkerClasses = {
    marked: 'mino-menu-guide__links--marked',
    marker: 'mino-menu-guide__marker',
    moving: 'mino-menu-guide__marker--moving',
};
const SIDE_MARKER_CLASSES: ActiveMarkerClasses = {
    marked: 'mino-side-list__rows--marked',
    marker: 'mino-side-list__marker',
    moving: 'mino-side-list__marker--moving',
};
const FILTERED_TONE = 'sand';
const DARK_TONE = 'dark';
const LEAVING_DISTANCE = 8;
const READING_DISTANCE = 140;
const LONGEST_LANDING = 1600;

export class MenuGuide {
    private readonly motion = window.matchMedia(MOTION_QUERY);

    private target: HTMLElement | null = null;

    private origin: Element | null = null;

    private landed: HTMLElement | null = null;

    private landing = 0;

    private frame = 0;

    private constructor(
        private readonly guide: HTMLElement,
        private readonly side: HTMLElement | null,
        private readonly rows: readonly GuideRow[],
        private readonly dishes: DishList,
    ) {
        window.addEventListener('scroll', () => this.schedule(), {
            passive: true,
        });
        window.addEventListener('resize', () => this.schedule());
        window.addEventListener('scrollend', () => this.arrive());
        this.follow();
    }

    public static mount(
        guide: HTMLElement,
        dishes: DishList,
    ): MenuGuide | null {
        const links = guide.querySelector<HTMLElement>(GuideSelector.Links);
        const side =
            guide
                .closest(GuideSelector.Card)
                ?.querySelector<HTMLElement>(GuideSelector.Side) ?? null;
        const sideRows = side?.querySelector<HTMLElement>(
            GuideSelector.SideRows,
        );
        const rows = [
            ...(links ? [new GuideRow(links, links, MARKER_CLASSES)] : []),
            ...(sideRows
                ? [
                      new GuideRow(
                          sideRows,
                          sideRows.parentElement ?? sideRows,
                          SIDE_MARKER_CLASSES,
                      ),
                  ]
                : []),
        ];

        return rows.length > 0 && dishes.categories.length > 0
            ? new MenuGuide(guide, side, rows, dishes)
            : null;
    }

    public refresh(): void {
        for (const row of this.rows) {
            row.show(this.dishes.categories);
        }
        this.follow();
    }

    public has(id: string): boolean {
        return this.dishes.categories.some((category) => category.id === id);
    }

    public jumpTo(id: string): void {
        const category = this.dishes.categories.find(
            (candidate) => candidate.id === id,
        );
        if (!category) {
            return;
        }

        this.target = category;
        this.origin = document.activeElement;
        this.activate(category);
        category.scrollIntoView({
            behavior: this.motion.matches ? 'smooth' : 'instant',
            block: 'start',
        });
        window.clearTimeout(this.landing);
        this.landing = window.setTimeout(() => this.arrive(), LONGEST_LANDING);
        const url = new URL(window.location.href);
        url.hash = id;
        changeAddress(AddressChange.Replace, url.href, window.history.state);
    }

    public land(id: string): void {
        const chosen = this.dishes.categories.find(
            (category) => category.id === id && !category.hidden,
        );
        this.landed = chosen ?? null;
        (
            chosen ?? this.guide.closest<HTMLElement>(GuideSelector.Card)
        )?.scrollIntoView({ behavior: 'instant', block: 'start' });
    }

    private arrive(): void {
        window.clearTimeout(this.landing);
        const index = document.querySelector(GuideSelector.LeavingIndex);
        if (this.target && index) {
            index.addEventListener('close', () => this.arrive(), {
                once: true,
            });

            return;
        }

        if (!this.hasMovedOn()) {
            this.target
                ?.querySelector<HTMLElement>(GuideSelector.Title)
                ?.focus({ preventScroll: true });
        }
        this.landed = this.target;
        this.target = null;
        this.follow();
    }

    private hasMovedOn(): boolean {
        const { activeElement } = document;

        return (
            activeElement !== this.origin &&
            activeElement !== document.body &&
            activeElement?.matches(GuideSelector.IndexOpener) !== true
        );
    }

    private schedule(): void {
        this.frame ||= requestAnimationFrame(() => {
            this.frame = 0;
            this.follow();
        });
    }

    private follow(): void {
        const { bottom, top } = this.guide.getBoundingClientRect();
        const start =
            this.guide.parentElement?.getBoundingClientRect().top ?? top;
        this.guide.classList.toggle(STUCK_CLASS, start < top - 1);
        this.guide.classList.toggle(
            LEAVING_CLASS,
            top <
                parseFloat(getComputedStyle(this.guide).top) - LEAVING_DISTANCE,
        );
        const isFiltered = this.dishes.categories.some(({ hidden }) => hidden);
        this.guide.dataset.tone = isFiltered
            ? FILTERED_TONE
            : (this.toneAt(bottom + 1) ?? this.guide.dataset.tone);
        if (this.side) {
            this.side.dataset.tone = isFiltered
                ? FILTERED_TONE
                : (this.toneBeside(this.side) ?? this.side.dataset.tone);
        }
        if (this.target) {
            return;
        }

        const categories = this.dishes.categories.filter(
            ({ hidden }) => !hidden,
        );
        const middle = (bottom + window.innerHeight) / 2;
        const current =
            this.stillLanded(bottom) ??
            categories.findLast(
                (category) => category.getBoundingClientRect().top <= middle,
            ) ??
            categories[0];
        if (current) {
            this.activate(current);
        }
    }

    private stillLanded(line: number): HTMLElement | null {
        if (this.landed) {
            const { bottom, top } = this.landed.getBoundingClientRect();
            if (
                this.landed.hidden ||
                bottom <= line ||
                Math.abs(top - line) > READING_DISTANCE
            ) {
                this.landed = null;
            }
        }

        return this.landed;
    }

    private toneBeside(side: HTMLElement): string | undefined {
        const { bottom, top } = (
            side.firstElementChild ?? side
        ).getBoundingClientRect();
        const isBesideDark = this.dishes.panels.some((panel) => {
            const box = panel.getBoundingClientRect();

            return (
                !panel.hidden &&
                panel.dataset.minoMenuPanel === DARK_TONE &&
                box.top < bottom &&
                box.bottom > top
            );
        });

        return isBesideDark ? DARK_TONE : this.toneAt(window.innerHeight / 2);
    }

    private toneAt(line: number): string | undefined {
        return this.dishes.panels.find(
            (panel) =>
                !panel.hidden && panel.getBoundingClientRect().bottom > line,
        )?.dataset.minoMenuPanel;
    }

    private activate({ id }: HTMLElement): void {
        for (const row of this.rows) {
            row.activate(id);
        }
    }
}
