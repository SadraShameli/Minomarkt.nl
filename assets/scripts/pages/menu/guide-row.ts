import {
    ActiveMarker,
    type ActiveMarkerClasses,
} from '~/scripts/components/active-marker';
import { changeText, MOTION_QUERY, nameInHash } from '~/scripts/utils';

const LINK_SELECTOR = 'a[href^="#"]';
const LIST_ITEM_SELECTOR = 'li';
const COUNT_SELECTOR = '[data-mino-side-list-count]';
const SHOWN_DISHES = '[data-mino-menu-dish]:not([hidden])';

export class GuideRow {
    private readonly motion = window.matchMedia(MOTION_QUERY);

    private marker: ActiveMarker | null = null;

    private active: HTMLAnchorElement | null = null;

    private readonly links: ReadonlyMap<string, HTMLAnchorElement>;

    public constructor(
        private readonly row: HTMLElement,
        private readonly scroller: HTMLElement,
        private readonly markerClasses: ActiveMarkerClasses,
    ) {
        this.links = new Map(
            [...row.querySelectorAll<HTMLAnchorElement>(LINK_SELECTOR)].map(
                (link) => [nameInHash(link.hash), link],
            ),
        );
    }

    public show(categories: readonly HTMLElement[]): void {
        for (const category of categories) {
            const { hidden, id } = category;
            const link = this.links.get(id);
            const count = link?.querySelector(COUNT_SELECTOR);
            if (count) {
                changeText(
                    count,
                    String(category.querySelectorAll(SHOWN_DISHES).length),
                );
            }
            const item = link?.closest<HTMLElement>(LIST_ITEM_SELECTOR) ?? link;
            if (item) {
                item.hidden = hidden;
            }
        }
    }

    public activate(id: string): void {
        const link = this.links.get(id);
        if (!link || link === this.active) {
            return;
        }

        this.active?.removeAttribute('aria-current');
        this.active = link;
        link.setAttribute('aria-current', 'true');
        if (this.marker) {
            this.marker.moveTo(link);
        } else {
            this.marker = new ActiveMarker(this.row, link, this.markerClasses);
        }
        this.reveal(link);
    }

    private reveal(link: HTMLElement): void {
        const box = this.scroller.getBoundingClientRect();
        const target = link.getBoundingClientRect();
        this.scroller.scrollTo({
            behavior: this.motion.matches ? 'smooth' : 'instant',
            left:
                this.scroller.scrollLeft +
                target.left -
                box.left -
                (box.width - target.width) / 2,
            top:
                this.scroller.scrollTop +
                target.top -
                box.top -
                (box.height - target.height) / 2,
        });
    }
}
