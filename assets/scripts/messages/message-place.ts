import {
    BAR_GAP,
    Floor,
    floorClearOf,
    HEADER_BAR,
    onLayoutMove,
    restingBox,
    type Room,
    sharesColumn,
    standingBars,
} from '~/scripts/card-pile';
import { on } from '~/scripts/utils';

const OBSTACLES = [
    '.mino-consent:not([inert]) .mino-card-pile__reach',
    '.mino-consent-button',
    '.mino-menu-receipt__action',
    '.mino-site-form__line',
].join(', ');
const WINDOW_OBSTACLES =
    '.mino-window__foot, .mino-catalogue-filters__foot, .mino-catalogue-bar, .mino-screen-viewer__foot';
const OPEN_WINDOW_SELECTOR = 'dialog[open], .modal.show';
const ARRIVING_MS = 600;
const VISIBILITY = { visibilityProperty: true };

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

function filledBox(element: HTMLElement): DOMRect {
    const box = restingBox(element);
    const parts = [...element.children]
        .filter(
            (part): part is HTMLElement =>
                part instanceof HTMLElement && part.checkVisibility(VISIBILITY),
        )
        .map(restingBox);
    if (parts.length === 0) {
        return box;
    }
    const left = Math.min(...parts.map((part) => part.left));
    const right = Math.max(...parts.map((part) => part.right));
    const bottom = Math.max(...parts.map((part) => part.bottom));

    return new DOMRect(left, box.top, right - left, bottom - box.top);
}

export class MessagePlace {
    private readonly floor: Floor;

    private frame = 0;

    private free: Room = { above: 0, below: 0, left: 0, right: 0 };

    private arrivedAt = 0;

    public constructor(
        private readonly region: HTMLElement,
        private readonly moved: () => void,
        private readonly closedHeight: () => number,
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

    private shown(root: ParentNode, selector: string): HTMLElement[] {
        return [...root.querySelectorAll<HTMLElement>(selector)].filter(
            (element) => element.checkVisibility(VISIBILITY),
        );
    }

    private measure(): void {
        const height = window.innerHeight;
        const host = this.region.parentElement;
        const isInWindow = host !== null && host !== document.body;
        const { left, right } = this.region.getBoundingClientRect();
        const column = { left, right };
        const obstacles = isInWindow
            ? this.shown(host, WINDOW_OBSTACLES).map(filledBox)
            : [
                  ...this.shown(document, OBSTACLES).map(restingBox),
                  ...standingBars(column),
              ];
        const view = window.visualViewport;
        const keyboard = view
            ? Math.max(0, height - view.height - view.offsetTop)
            : 0;
        const { rest } = this.floor;
        const floor = floorClearOf(
            obstacles.filter((box) => sharesColumn(column, box)),
            Math.max(rest, keyboard > 0 ? keyboard + BAR_GAP : 0),
            this.closedHeight(),
        );
        this.floor.stand(
            floor,
            this.region.dataset.minoToastsUsed !== undefined &&
                performance.now() - this.arrivedAt > ARRIVING_MS,
        );
        const ceiling = isInWindow
            ? 0
            : Math.max(
                  0,
                  ...this.shown(document, HEADER_BAR).map(
                      (bar) => restingBox(bar).bottom,
                  ),
              );
        this.free = {
            above: height - floor - ceiling - BAR_GAP,
            below: floor > rest ? BAR_GAP : rest,
            left,
            right: document.documentElement.clientWidth - right,
        };
        this.region.style.setProperty(
            '--toasts-room',
            `${Math.round(this.free.above)}px`,
        );
    }
}
