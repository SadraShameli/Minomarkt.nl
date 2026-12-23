import {
    BAR_GAP,
    Floor,
    floorOver,
    HEADER_BAR,
    onLayoutMove,
    type Room,
    sharesColumn,
    standingBars,
} from '~/scripts/card-pile';
import { on } from '~/scripts/utils';

const OBSTACLES = [
    '.mino-consent:not([inert]) .mino-card-pile__reach',
    '.mino-consent-button',
    '.mino-menu-receipt__action',
].join(', ');
const LOW_FORM = '.mino-site-form__line';
const WINDOW_OBSTACLES =
    '.mino-window__foot, .mino-catalogue-filters__foot, .mino-catalogue-bar, .mino-screen-viewer__foot';
const OPEN_WINDOW_SELECTOR = 'dialog[open], .modal.show';
const LOW_PART = 0.7;
const ARRIVING_MS = 600;
const VISIBILITY = { opacityProperty: true, visibilityProperty: true };

function openWindow(): HTMLElement | null {
    const windows = [
        ...document.querySelectorAll<HTMLElement>(OPEN_WINDOW_SELECTOR),
    ].filter(
        (candidate) =>
            candidate.matches(':modal') ||
            !(candidate instanceof HTMLDialogElement),
    );

    return windows.at(-1) ?? null;
}

export class MessagePlace {
    private readonly floor: Floor;

    private frame = 0;

    private free: Room = { above: 0, below: 0, left: 0, right: 0 };

    private arrivedAt = 0;

    public constructor(
        private readonly region: HTMLElement,
        private readonly moved: () => void,
    ) {
        this.floor = new Floor(region, () => this.plan());
    }

    public get height(): number {
        return this.free.above;
    }

    public get room(): Room {
        return this.free;
    }

    public watch(): void {
        new MutationObserver(() => this.settle()).observe(
            document.documentElement,
            { attributeFilter: ['open'], attributes: true, subtree: true },
        );
        for (const type of ['shown.bs.modal', 'show.bs.modal']) {
            document.addEventListener(type, () =>
                window.requestAnimationFrame(() => this.settle()),
            );
        }
        document.addEventListener('hide.bs.modal', ({ target }) => {
            if (target instanceof Node && target.contains(this.region)) {
                this.moveTo(document.body);
            }
        });
        onLayoutMove(() => this.plan());
        on('mino:consent:moved', () => this.plan());
        window.visualViewport?.addEventListener('resize', () => this.plan());
        new MutationObserver(() => this.plan()).observe(document.body, {
            childList: true,
        });
    }

    public show(): void {
        this.arrivedAt = performance.now();
        this.settle();
        this.measure();
    }

    public hide(): void {
        if (this.region.matches(':popover-open')) {
            this.region.hidePopover();
        }
    }

    public plan(): void {
        if (this.frame === 0 && this.region.matches(':popover-open')) {
            this.frame = window.requestAnimationFrame(() => {
                this.frame = 0;
                this.measure();
                this.moved();
            });
        }
    }

    private settle(): void {
        this.moveTo(openWindow() ?? document.body);
        this.plan();
    }

    private moveTo(host: HTMLElement): void {
        const isUsed = this.region.dataset.minoToastsUsed !== undefined;
        const isMoved = this.region.parentElement !== host;
        if (isMoved) {
            host.append(this.region);
        }
        if (isUsed && !this.region.matches(':popover-open')) {
            this.region.showPopover();
        }
        if (isMoved && isUsed) {
            this.arrivedAt = performance.now();
            this.measure();
            this.moved();
        }
    }

    private isLow(element: Element): boolean {
        const { bottom, top } = element.getBoundingClientRect();

        return (
            bottom > window.innerHeight * LOW_PART && top < window.innerHeight
        );
    }

    private measure(): void {
        const height = window.innerHeight;
        const host = this.region.parentElement;
        const isInWindow = host !== null && host !== document.body;
        const { left, right } = this.region.getBoundingClientRect();
        const column = { left, right };
        const rectangles = [
            ...(isInWindow
                ? host.querySelectorAll(WINDOW_OBSTACLES)
                : document.querySelectorAll(
                      `${OBSTACLES}, ${HEADER_BAR}, ${LOW_FORM}`,
                  )),
        ]
            .filter(
                (element) =>
                    element.checkVisibility(VISIBILITY) &&
                    (!element.matches(LOW_FORM) || this.isLow(element)),
            )
            .map((element) => element.getBoundingClientRect())
            .filter((box) => sharesColumn(column, box));
        if (!isInWindow) {
            rectangles.push(...standingBars(column));
        }
        const lower = rectangles.filter(
            ({ bottom, top }) => bottom > height * LOW_PART && top > BAR_GAP,
        );
        const upper = rectangles.filter((box) => !lower.includes(box));
        const view = window.visualViewport;
        const keyboard = view
            ? Math.max(0, height - view.height - view.offsetTop)
            : 0;
        const floor = Math.max(
            keyboard > 0 ? keyboard + BAR_GAP : 0,
            floorOver(lower),
        );
        this.floor.stand(
            floor,
            this.region.dataset.minoToastsUsed !== undefined &&
                performance.now() - this.arrivedAt > ARRIVING_MS,
        );
        const bottom = parseFloat(getComputedStyle(this.region).bottom);
        this.free = {
            above:
                height -
                Math.max(floor, Number.isNaN(bottom) ? 0 : bottom) -
                Math.max(0, ...upper.map((box) => box.bottom)) -
                BAR_GAP,
            below: floor > 0 ? BAR_GAP : bottom,
            left,
            right: document.documentElement.clientWidth - right,
        };
        this.region.style.setProperty(
            '--toasts-room',
            `${Math.round(this.free.above)}px`,
        );
    }
}
