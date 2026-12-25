import {
    BAR_GAP,
    type Column,
    Floor,
    floorClearOf,
    HEADER_BAR,
    onLayoutMove,
    restingBox,
    type Room,
    sharesColumn,
    standingBars,
} from '~/scripts/card-pile';
import { liftClearOfControls } from '~/scripts/order-bar';
import {
    DESKTOP_QUERY,
    HAS_POPOVER,
    isVisible,
    keyboardHeight,
    on,
    OPEN_POPOVER,
} from '~/scripts/utils';

const NOTICE = '.mino-consent:not([inert]) .mino-card-pile__reach';
const OBSTACLES = [
    '.mino-consent-button',
    '.mino-menu-receipt__action',
    '.mino-site-form__line:focus-within',
    'main :is(input, select, textarea):focus',
].join(', ');
const WINDOW_OBSTACLES =
    '.mino-window__foot, .mino-catalogue-filters__foot, .mino-catalogue-bar, .mino-screen-viewer__foot';
const WINDOW_SHEET = '.mino-window__sheet';
const OPEN_WINDOW_SELECTOR =
    'dialog[open]:not([data-mino-closing]), .modal.show';
const SHOWN_CLASS = 'mino-messages-shown';
const ARRIVING_MS = 600;
const LIFT = { most: 120, step: 12 } as const;

export interface PileOnPlace {
    readonly closedHeight: number;
    readonly frontHeight: number;
    readonly hasConfirmations: boolean;
    leave: (confirmationsToo: boolean) => void;
    moved: () => void;
    silence: () => void;
}

interface Reach {
    boxes: readonly DOMRect[];
    height: number;
    keyboard: number;
    window: HTMLElement | null;
}

function openWindow(closing: EventTarget | null): HTMLElement | null {
    const windows = [
        ...document.querySelectorAll<HTMLElement>(OPEN_WINDOW_SELECTOR),
    ].filter(
        (candidate) =>
            candidate !== closing &&
            (candidate.matches(':modal') ||
                !(candidate instanceof HTMLDialogElement)),
    );

    return windows.at(-1) ?? null;
}

function filledBox(element: HTMLElement): DOMRect {
    const box = restingBox(element);
    const parts = [...element.children]
        .filter(
            (part): part is HTMLElement =>
                part instanceof HTMLElement && isVisible(part),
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

function sheetsOf(opened: HTMLElement): HTMLElement[] {
    return opened instanceof HTMLDialogElement
        ? [opened]
        : [...opened.querySelectorAll<HTMLElement>(WINDOW_SHEET)];
}

export class MessagePlace {
    private readonly desktop = window.matchMedia(DESKTOP_QUERY);

    private readonly floor: Floor;

    private readonly sheetSizes = new ResizeObserver(() => this.plan());

    private frame = 0;

    private free: Room = { above: 0, below: 0, left: 0, right: 0 };

    private arrivedAt = 0;

    private closing: EventTarget | null = null;

    private isLeaving = false;

    private isReturning = false;

    private isUnseen = false;

    private isFromBefore = false;

    private last: null | Reach = null;

    private lift = 0;

    private openHeight = 0;

    private stands = false;

    public constructor(
        private readonly region: HTMLElement,
        private readonly pile: PileOnPlace,
    ) {
        this.floor = new Floor(region, () => this.plan());
    }

    public get height(): number {
        return this.openHeight;
    }

    public get room(): Room {
        return this.free;
    }

    public watch(): void {
        new MutationObserver(() => this.settle()).observe(
            document.documentElement,
            {
                attributeFilter: ['data-mino-closing', 'open'],
                attributes: true,
                subtree: true,
            },
        );
        for (const type of ['shown.bs.modal', 'show.bs.modal']) {
            document.addEventListener(type, () => {
                this.closing = null;
                window.requestAnimationFrame(() => this.settle());
            });
        }
        document.addEventListener('hide.bs.modal', ({ target }) => {
            this.closing = target;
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
        document.body.classList.add(SHOWN_CLASS);
        this.arrivedAt = performance.now();
        this.moveTo(openWindow(this.closing) ?? document.body);
    }

    public stand(isAlone: boolean): boolean {
        const { current } = this.floor;
        this.stands &&= !isAlone;
        this.isLeaving = false;
        this.isFromBefore = false;
        if (isAlone) {
            this.lift = 0;
        }
        this.measure();
        if (isAlone && this.region.parentElement === document.body) {
            this.lift = this.freeLift();
            this.measure();
        }
        this.stands = true;
        if (isAlone) {
            this.isUnseen = true;
            window.requestAnimationFrame(() => {
                this.isUnseen = false;
            });
        }

        return this.floor.current !== current;
    }

    public comeBack(): void {
        this.isLeaving = false;
        this.isReturning = true;
        this.measure();
        this.isReturning = false;
        this.stands = true;
    }

    public hide(): void {
        document.body.classList.remove(SHOWN_CLASS);
        this.lift = 0;
        this.stands = false;
        this.isLeaving = false;
        if (HAS_POPOVER && this.region.matches(OPEN_POPOVER)) {
            this.region.hidePopover();
        }
    }

    public plan(): void {
        if (this.frame === 0 && this.isShown) {
            this.frame = window.requestAnimationFrame(() => {
                this.frame = 0;
                this.measure();
                this.pile.moved();
            });
        }
    }

    private get isShown(): boolean {
        return HAS_POPOVER ? this.region.matches(OPEN_POPOVER) : this.stands;
    }

    private settle(): void {
        this.moveTo(openWindow(this.closing) ?? document.body);
        this.plan();
    }

    private moveTo(host: HTMLElement): void {
        const isUsed = this.region.dataset.minoToastsUsed !== undefined;
        const isMoved = this.region.parentElement !== host;
        if (isMoved) {
            this.pile.silence();
            host.append(this.region);
            this.watchSheets(host);
        }
        if (isUsed && HAS_POPOVER && !this.region.matches(OPEN_POPOVER)) {
            this.region.showPopover();
        }
        if (isMoved && isUsed) {
            this.arrivedAt = performance.now();
            this.measure();
            this.pile.moved();
        }
    }

    private watchSheets(host: HTMLElement): void {
        this.sheetSizes.disconnect();
        if (host !== document.body) {
            sheetsOf(host).forEach((sheet) => this.sheetSizes.observe(sheet));
        }
    }

    private shown(root: ParentNode, selector: string): HTMLElement[] {
        return [...root.querySelectorAll<HTMLElement>(selector)].filter(
            isVisible,
        );
    }

    private get obstacles(): string {
        return this.desktop.matches ? `${NOTICE}, ${OBSTACLES}` : OBSTACLES;
    }

    private freeLift(): number {
        const { left, width } = this.region.getBoundingClientRect();
        const { closedHeight } = this.pile;
        const top = window.innerHeight - this.floor.current - closedHeight;
        const lift = liftClearOfControls(
            new DOMRect(left, top, width, closedHeight),
            this.region,
            LIFT,
        );

        return lift && this.floor.current + lift;
    }

    private reach(column: Column): Reach {
        const host = this.region.parentElement;
        const openedWindow = host === document.body ? null : host;
        const boxes = openedWindow
            ? this.shown(openedWindow, WINDOW_OBSTACLES).map(filledBox)
            : [
                  ...this.shown(document, this.obstacles).map(restingBox),
                  ...standingBars(column),
              ];

        return {
            boxes: boxes.filter((box) => sharesColumn(column, box)),
            height: window.innerHeight,
            keyboard: keyboardHeight(),
            window: openedWindow,
        };
    }

    private measure(): void {
        if (this.isLeaving) {
            return;
        }
        const { left, right } = this.region.getBoundingClientRect();
        const column = { left, right };
        const reach = this.reach(column);
        const { boxes, height, keyboard } = reach;
        const { rest } = this.floor;
        const goal = this.belowHeader(
            floorClearOf(
                boxes,
                Math.max(
                    rest,
                    reach.window ? 0 : this.lift,
                    keyboard > 0 ? keyboard + BAR_GAP : 0,
                ),
                this.pile.closedHeight,
            ),
            reach,
        );
        const { last } = this;
        this.last = reach;
        if (
            this.stands &&
            !this.isUnseen &&
            last &&
            this.isAboutWindow(reach, last)
        ) {
            const isOpened = reach.window !== last.window;
            this.isFromBefore =
                reach.window !== null && (isOpened || this.isFromBefore);
            if (!this.mayStay(reach, isOpened, goal, column)) {
                this.isLeaving = true;
                this.pile.leave(this.isFromBefore);

                return;
            }
        } else {
            const { current } = this.floor;
            const mayKeep =
                this.isReturning &&
                reach.window !== null &&
                floorClearOf(boxes, current, this.pile.closedHeight) ===
                    current;
            this.floor.stand(
                mayKeep ? current : goal,
                this.stands && performance.now() - this.arrivedAt > ARRIVING_MS,
            );
        }

        this.measureRoom(reach, column);
    }

    private ceiling(opened: HTMLElement | null): number {
        return opened
            ? 0
            : Math.max(
                  0,
                  ...this.shown(document, HEADER_BAR).map(
                      (bar) => restingBox(bar).bottom,
                  ),
              );
    }

    private belowHeader(
        goal: number,
        { height, window: opened }: Reach,
    ): number {
        const excess =
            goal + this.pile.closedHeight - (height - this.ceiling(opened));

        return excess > 0 && excess <= BAR_GAP ? goal - excess : goal;
    }

    private isAboutWindow(now: Reach, last: Reach): boolean {
        return (
            now.window !== last.window ||
            (now.window !== null &&
                now.height === last.height &&
                now.keyboard === 0 &&
                last.keyboard === 0)
        );
    }

    private mayStay(
        { boxes, window: opened }: Reach,
        isOpened: boolean,
        goal: number,
        column: Column,
    ): boolean {
        const { current } = this.floor;
        if (!opened) {
            return goal === Math.round(current);
        }
        const { closedHeight, frontHeight, hasConfirmations } = this.pile;
        const height = isOpened ? closedHeight : frontHeight;
        if (floorClearOf(boxes, current, height) !== current) {
            return false;
        }

        return (
            !this.isFromBefore ||
            !hasConfirmations ||
            !sheetsOf(opened)
                .map(restingBox)
                .some(
                    (sheet) =>
                        sharesColumn(column, sheet) &&
                        window.innerHeight - sheet.top > current &&
                        window.innerHeight - sheet.bottom < current + height,
                )
        );
    }

    private measureRoom(
        { boxes, height, window: opened }: Reach,
        { left, right }: Column,
    ): void {
        const { current, rest } = this.floor;
        const ceiling = this.ceiling(opened);
        this.openHeight = height - current - ceiling - BAR_GAP;
        const nearest = opened
            ? boxes
                  .map(({ bottom }) => height - bottom - current)
                  .filter((above) => above >= this.pile.frontHeight)
            : [];
        this.free = {
            above: Math.min(this.openHeight, ...nearest),
            below: current > rest ? BAR_GAP : rest,
            left,
            right: document.documentElement.clientWidth - right,
        };
        this.region.style.setProperty(
            '--toasts-room',
            `${Math.round(this.openHeight)}px`,
        );
    }
}
