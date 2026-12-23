import {
    ActiveMarker,
    type ActiveMarkerClasses,
} from '~/scripts/components/active-marker';
import { MOTION_QUERY } from '~/scripts/utils';

import type { DishList } from './dish-list';

enum GuideSelector {
    Card = '[data-mino-menu-card]',
    Links = '[data-mino-menu-links]',
    Link = 'a[href^="#"]',
    Title = 'h2',
}

const LEAVING_CLASS = 'mino-menu-guide--leaving';
const STUCK_CLASS = 'mino-menu-guide--stuck';
const MARKER_CLASSES: ActiveMarkerClasses = {
    marked: 'mino-menu-guide__links--marked',
    marker: 'mino-menu-guide__marker',
    moving: 'mino-menu-guide__marker--moving',
};
const FILTERED_TONE = 'sand';
const LEAVING_DISTANCE = 8;
const READING_DISTANCE = 140;
const LONGEST_LANDING = 1600;

interface Stop {
    category: HTMLElement;
    link: HTMLAnchorElement;
}

function isInMenu(stop: Stop): boolean {
    return !stop.category.hidden;
}

export class MenuGuide {
    private readonly marker: ActiveMarker;

    private readonly motion = window.matchMedia(MOTION_QUERY);

    private active: Stop;

    private target: Stop | null = null;

    private landing = 0;

    private frame = 0;

    private constructor(
        private readonly guide: HTMLElement,
        private readonly links: HTMLElement,
        private readonly dishes: DishList,
        private readonly stops: readonly Stop[],
        first: Stop,
    ) {
        this.active = first;
        first.link.setAttribute('aria-current', 'true');
        this.marker = new ActiveMarker(links, first.link, MARKER_CLASSES);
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
        const stops = [
            ...(links?.querySelectorAll<HTMLAnchorElement>(
                GuideSelector.Link,
            ) ?? []),
        ].flatMap((link) => {
            const category = dishes.categories.find(
                ({ id }) => id === decodeURIComponent(link.hash.slice(1)),
            );

            return category ? [{ category, link }] : [];
        });
        const [first] = stops;

        return links && first
            ? new MenuGuide(guide, links, dishes, stops, first)
            : null;
    }

    public refresh(): void {
        for (const { category, link } of this.stops) {
            link.hidden = category.hidden;
        }
        this.follow();
    }

    public has(id: string): boolean {
        return this.stops.some(({ category }) => category.id === id);
    }

    public jumpTo(id: string): void {
        const stop = this.stops.find(({ category }) => category.id === id);
        if (!stop) {
            return;
        }

        this.target = stop;
        this.activate(stop);
        stop.category.scrollIntoView({
            behavior: this.motion.matches ? 'smooth' : 'instant',
            block: 'start',
        });
        window.clearTimeout(this.landing);
        this.landing = window.setTimeout(() => this.arrive(), LONGEST_LANDING);
        const url = new URL(window.location.href);
        url.hash = id;
        window.history.replaceState(window.history.state, '', url);
    }

    public land(id: string): void {
        const chosen = this.dishes.categories.find(
            (category) => category.id === id && !category.hidden,
        );
        (
            chosen ?? this.guide.closest<HTMLElement>(GuideSelector.Card)
        )?.scrollIntoView({ behavior: 'instant', block: 'start' });
    }

    private arrive(): void {
        window.clearTimeout(this.landing);
        this.target?.category
            .querySelector<HTMLElement>(GuideSelector.Title)
            ?.focus({ preventScroll: true });
        this.target = null;
        this.follow();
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
        const panel = this.dishes.panels.find(
            (candidate) =>
                !candidate.hidden &&
                candidate.getBoundingClientRect().bottom > bottom + 1,
        );
        const isFiltered = this.stops.some(({ link }) => link.hidden);
        this.guide.dataset.tone = isFiltered
            ? FILTERED_TONE
            : (panel?.dataset.minoMenuPanel ?? this.guide.dataset.tone);
        if (this.target) {
            return;
        }

        const stops = this.stops.filter(isInMenu);
        const current =
            stops.findLast(
                ({ category }) =>
                    category.getBoundingClientRect().top <=
                    bottom + READING_DISTANCE,
            ) ?? stops[0];
        if (current) {
            this.activate(current);
        }
    }

    private activate(stop: Stop): void {
        if (stop === this.active) {
            return;
        }

        this.active.link.removeAttribute('aria-current');
        this.active = stop;
        const { link } = stop;
        link.setAttribute('aria-current', 'true');
        this.marker.moveTo(link);
        this.links.scrollTo({
            behavior: this.motion.matches ? 'smooth' : 'instant',
            left:
                link.offsetLeft -
                (this.links.clientWidth - link.offsetWidth) / 2,
        });
    }
}
