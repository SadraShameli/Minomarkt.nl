import { isCardRow, pageSpan, type Span } from '~/scripts/moving-row';
import {
    DESKTOP_QUERY,
    MOTION_QUERY,
    nameInHash,
    onWindowWhilePlaced,
    steadyScreenHeight,
} from '~/scripts/utils';

interface HeldSpan {
    start: number;
    end: number;
}

type LengthOf = () => number;

enum HoldWhen {
    Always,
    Fitting,
}

const SECTION_SELECTOR = '[data-mino-held]';
const PHONE_ONLY_SELECTOR = '[data-mino-held="phone"]';
const ROW_SELECTOR = '[data-mino-row]';
const ROW_PACE = 0.95;
const ROW_DONE = 0.88;
const CARD_PACE = {
    after: 0.1,
    before: 0.05,
    narrow: 0.35,
    wide: 0.45,
} as const;
const LEAST_REACH = 8;
const LENGTH_PROPERTY = '--held-length';
const TOP_PROPERTY = '--held-top';
const FILL_PROPERTY = '--held-fill';
const NEXT_COLOR_PROPERTY = '--held-next-color';
const HOLDING_CLASS = 'mino-held--holding';
const EDGE_CLASS = 'mino-held__edge';
const FOOTER_SELECTOR = '.mino-footer';
const ADMIN_BAR_PROPERTY = '--wp-admin--admin-bar--height';
const ORDER_BAR_SELECTOR = '.mino-order-bar';
const TITLE_SELECTOR = 'h2';
const CLEARANCE = { bar: 128, bottom: 66, top: 112 } as const;
const HEADER_CLEARANCE = { phone: 82, wide: 98 } as const;

function visibleTarget(): HTMLElement | null {
    const target = document.getElementById(nameInHash(window.location.hash));
    const top = target?.getBoundingClientRect().top ?? -1;

    return top >= 0 && top < window.innerHeight ? target : null;
}

function showsOrderBar(): boolean {
    const bar = document.querySelector<HTMLElement>(ORDER_BAR_SELECTOR);

    return bar !== null && bar.offsetHeight > 0;
}

export class HeldSection {
    private length = 0;

    private top = 0;

    private constructor(
        private readonly section: HTMLElement,
        private readonly view: HTMLElement,
        private readonly lengthOf: LengthOf,
        private readonly holdWhen: HoldWhen,
    ) {
        const target = visibleTarget();
        const measure = (): void => this.measure();
        this.addEdge();
        const sizes = new ResizeObserver(measure);
        onWindowWhilePlaced(section, ['resize'], measure, () =>
            sizes.disconnect(),
        );
        sizes.observe(view);
        measure();
        target?.scrollIntoView({ behavior: 'instant' });
    }

    public static around(
        view: HTMLElement,
        lengthOf: LengthOf,
        holdWhen = HoldWhen.Always,
    ): HeldSection | null {
        const section = view.closest<HTMLElement>(SECTION_SELECTOR);

        return section && window.matchMedia(MOTION_QUERY).matches
            ? new HeldSection(section, view, lengthOf, holdWhen)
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
            behavior: window.matchMedia(MOTION_QUERY).matches
                ? 'smooth'
                : 'instant',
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

    private titleOffset(): number {
        const title = this.view.querySelector(TITLE_SELECTOR);

        return title
            ? title.getBoundingClientRect().top -
                  this.view.getBoundingClientRect().top
            : 0;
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
        const fill =
            steadyScreenHeight() -
            (showsOrderBar() ? CLEARANCE.bar : CLEARANCE.bottom);
        const room = fill - clearTop - height;
        const header = window.matchMedia(DESKTOP_QUERY).matches
            ? HEADER_CLEARANCE.wide
            : HEADER_CLEARANCE.phone;
        const leastRoom = header - CLEARANCE.top - this.titleOffset();
        this.section.style.setProperty(FILL_PROPERTY, `${String(fill)}px`);
        this.section.style.setProperty(
            TOP_PROPERTY,
            `${String(clearTop + (room > 0 ? room / 2 : Math.max(room, leastRoom)))}px`,
        );
        this.top = parseFloat(getComputedStyle(this.view).top) || 0;
        const holds = this.holdWhen === HoldWhen.Always || room >= leastRoom;
        this.length = holds ? Math.round(Math.max(0, this.lengthOf())) : 0;
        this.section.classList.toggle(HOLDING_CLASS, this.isHolding);
        this.section.style.setProperty(
            LENGTH_PROPERTY,
            `${String(this.length)}px`,
        );
    }
}

function cardScreens(track: HTMLElement): number {
    const [first, second] = Array.from(track.children);
    const reach = track.scrollWidth - track.clientWidth;
    if (!first || !second || reach < LEAST_REACH) {
        return 0;
    }

    const step =
        second.getBoundingClientRect().left -
        first.getBoundingClientRect().left;
    const pace = window.matchMedia(DESKTOP_QUERY).matches
        ? CARD_PACE.wide
        : CARD_PACE.narrow;

    return (reach / step) * pace;
}

function heldCardsSpan(
    track: HTMLElement,
    row: HTMLElement,
): (() => Span) | null {
    const edges = CARD_PACE.before + CARD_PACE.after;
    const held = HeldSection.around(
        row,
        () => {
            const screens = cardScreens(track);

            return screens > 0 ? (screens + edges) * steadyScreenHeight() : 0;
        },
        HoldWhen.Fitting,
    );

    return held
        ? () => {
              if (!held.isHolding) {
                  return pageSpan(track);
              }

              const hold = held.span();
              const screens = cardScreens(track);
              const screen = (hold.end - hold.start) / (screens + edges);
              const start = hold.start + CARD_PACE.before * screen;

              return {
                  end: Math.max(start + 1, start + screens * screen),
                  hold,
                  start,
              };
          }
        : null;
}

function isLetGo(track: HTMLElement): boolean {
    return (
        track.closest(PHONE_ONLY_SELECTOR) !== null &&
        window.matchMedia(DESKTOP_QUERY).matches
    );
}

export function heldRowSpan(
    track: HTMLElement,
    spanWhenLetGo: () => Span = () => pageSpan(track),
): (() => Span) | null {
    const row = track.closest<HTMLElement>(ROW_SELECTOR);
    if (row && isCardRow(track)) {
        return heldCardsSpan(track, row);
    }

    const held = row
        ? HeldSection.around(
              row,
              () =>
                  isLetGo(track)
                      ? 0
                      : (track.scrollWidth - track.clientWidth) * ROW_PACE,
          )
        : null;

    return held
        ? () => {
              if (!held.isHolding) {
                  return spanWhenLetGo();
              }

              const hold = held.span();
              const { end, start } = hold;

              return { end: start + (end - start) * ROW_DONE, hold, start };
          }
        : null;
}
