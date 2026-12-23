import {
    ActiveMarker,
    type ActiveMarkerClasses,
} from '~/scripts/components/active-marker';
import { MOTION_QUERY } from '~/scripts/utils';

const LINK_SELECTOR = 'a[href^="#"]';
const LIST_ITEM_SELECTOR = 'li';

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
                (link) => [decodeURIComponent(link.hash.slice(1)), link],
            ),
        );
    }

    public show(categories: readonly HTMLElement[]): void {
        for (const { hidden, id } of categories) {
            const link = this.links.get(id);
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
        this.scroller.scrollBy({
            behavior: this.motion.matches ? 'smooth' : 'instant',
            left: target.left - box.left - (box.width - target.width) / 2,
            top: target.top - box.top - (box.height - target.height) / 2,
        });
    }
}
