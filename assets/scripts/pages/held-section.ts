import { MOTION_QUERY } from '~/scripts/utils';

interface HeldSpan {
    start: number;
    end: number;
}

type LengthOf = () => number;

const SECTION_SELECTOR = '[data-mino-held]';
const ROW_SELECTOR = '[data-mino-row]';
const ROW_PACE = 0.95;
const ROW_DONE = 0.88;
const LENGTH_PROPERTY = '--held-length';
const TOP_PROPERTY = '--held-top';
const FILL_PROPERTY = '--held-fill';
const NEXT_COLOR_PROPERTY = '--held-next-color';
const HOLDING_CLASS = 'mino-held--holding';
const EDGE_CLASS = 'mino-held__edge';
const FOOTER_SELECTOR = '.mino-footer';
const ADMIN_BAR_PROPERTY = '--wp-admin--admin-bar--height';
const CLEARANCE = { bottom: 128, top: 112 } as const;

function visibleTarget(): HTMLElement | null {
    const target = document.getElementById(
        decodeURIComponent(window.location.hash.slice(1)),
    );
    const top = target?.getBoundingClientRect().top ?? -1;

    return top >= 0 && top < window.innerHeight ? target : null;
}

export class HeldSection {
    private length = 0;

    private top = 0;

    private constructor(
        private readonly section: HTMLElement,
        private readonly view: HTMLElement,
        private readonly lengthOf: LengthOf,
    ) {
        const target = visibleTarget();
        const measure = (): void => this.measure();
        this.addEdge();
        window.addEventListener('resize', measure);
        new ResizeObserver(measure).observe(view);
        measure();
        target?.scrollIntoView({ behavior: 'instant' });
    }

    public static around(
        view: HTMLElement,
        lengthOf: LengthOf,
    ): HeldSection | null {
        const section = view.closest<HTMLElement>(SECTION_SELECTOR);

        return section && window.matchMedia(MOTION_QUERY).matches
            ? new HeldSection(section, view, lengthOf)
            : null;
    }

    public get isHolding(): boolean {
        return this.length > 0;
    }

    public span(): HeldSpan {
        const start =
            this.section.getBoundingClientRect().top +
            parseFloat(getComputedStyle(this.section).paddingTop) +
            window.scrollY -
            this.top;

        return { end: start + this.length, start };
    }

    public progress(): number {
        if (!this.isHolding) {
            return 0;
        }

        return Math.min(
            1,
            Math.max(0, (window.scrollY - this.span().start) / this.length),
        );
    }

    public scrollTo(progress: number): void {
        window.scrollTo({
            behavior: 'smooth',
            top: this.span().start + progress * this.length,
        });
    }

    private addEdge(): void {
        const edge = document.createElement('div');
        edge.className = EDGE_CLASS;
        edge.setAttribute('aria-hidden', 'true');
        this.section.append(edge);

        const next =
            this.section.nextElementSibling ??
            document.querySelector(FOOTER_SELECTOR);
        if (next) {
            this.section.style.setProperty(
                NEXT_COLOR_PROPERTY,
                getComputedStyle(next).backgroundColor,
            );
        }
    }

    private measure(): void {
        const height = this.view.offsetHeight;
        const clearTop =
            CLEARANCE.top +
            (parseFloat(
                getComputedStyle(this.section).getPropertyValue(
                    ADMIN_BAR_PROPERTY,
                ),
            ) || 0);
        const fill = document.documentElement.clientHeight - CLEARANCE.bottom;
        const room = fill - clearTop - height;
        this.section.style.setProperty(FILL_PROPERTY, `${String(fill)}px`);
        this.section.style.setProperty(
            TOP_PROPERTY,
            `${String(clearTop + (room > 0 ? room / 2 : room))}px`,
        );
        this.top = parseFloat(getComputedStyle(this.view).top) || 0;
        this.length = Math.round(Math.max(0, this.lengthOf()));
        this.section.classList.toggle(HOLDING_CLASS, this.isHolding);
        this.section.style.setProperty(
            LENGTH_PROPERTY,
            `${String(this.length)}px`,
        );
    }
}

export function heldRowSpan(track: HTMLElement): (() => HeldSpan) | null {
    const row = track.closest<HTMLElement>(ROW_SELECTOR);
    const held = row
        ? HeldSection.around(
              row,
              () => (track.scrollWidth - track.clientWidth) * ROW_PACE,
          )
        : null;

    return held
        ? () => {
              const { end, start } = held.span();

              return { end: start + (end - start) * ROW_DONE, start };
          }
        : null;
}
