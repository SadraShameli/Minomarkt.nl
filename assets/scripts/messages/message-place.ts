const OBSTACLES = [
    '.mino-order-bar',
    '.mino-catalogue-bar',
    '.mino-consent',
    '.mino-consent-button',
    '.mino-menu-receipt__action',
].join(', ');
const LOW_FORM = '.mino-site-form__line';
const WINDOW_OBSTACLES =
    '.mino-window__foot, .mino-catalogue-filters__foot, .mino-catalogue-bar, .mino-screen-viewer__foot';
const HEADER_SELECTOR = '.mino-header-bar__bar';
const OPEN_WINDOW_SELECTOR = 'dialog[open], .modal.show';
const GAP = 12;
const LOW_PART = 0.7;
const VISIBILITY = { opacityProperty: true, visibilityProperty: true };
const MOVES = ['scroll', 'resize', 'transitionend', 'animationend', 'click'];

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
    private frame = 0;

    private room = 0;

    public constructor(
        private readonly region: HTMLElement,
        private readonly moved: () => void,
    ) {}

    public get height(): number {
        return this.room;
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
        for (const type of MOVES) {
            window.addEventListener(type, () => this.plan(), {
                capture: true,
                passive: true,
            });
        }
        window.visualViewport?.addEventListener('resize', () => this.plan());
    }

    public show(): void {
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
        if (this.region.parentElement !== host) {
            host.append(this.region);
        }
        if (isUsed && !this.region.matches(':popover-open')) {
            this.region.showPopover();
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
        const rectangles = [
            ...(isInWindow
                ? host.querySelectorAll(WINDOW_OBSTACLES)
                : document.querySelectorAll(
                      `${OBSTACLES}, ${HEADER_SELECTOR}, ${LOW_FORM}`,
                  )),
        ]
            .filter(
                (element) =>
                    element.checkVisibility(VISIBILITY) &&
                    (!element.matches(LOW_FORM) || this.isLow(element)),
            )
            .map((element) => element.getBoundingClientRect())
            .filter(
                (box) => box.height > 0 && box.left < right && box.right > left,
            );
        const lower = rectangles.filter(
            ({ bottom, top }) => bottom > height * LOW_PART && top > GAP,
        );
        const upper = rectangles.filter((box) => !lower.includes(box));
        const view = window.visualViewport;
        const keyboard = view
            ? Math.max(0, height - view.height - view.offsetTop)
            : 0;
        const floor = Math.max(
            keyboard > 0 ? keyboard + GAP : 0,
            ...lower.map(({ top }) => height - top + GAP),
        );
        this.region.style.setProperty(
            '--toasts-floor',
            `${Math.round(floor)}px`,
        );
        const bottom = parseFloat(getComputedStyle(this.region).bottom);
        this.room =
            height -
            Math.max(floor, Number.isNaN(bottom) ? 0 : bottom) -
            Math.max(0, ...upper.map((box) => box.bottom)) -
            GAP;
        this.region.style.setProperty(
            '--toasts-room',
            `${Math.round(this.room)}px`,
        );
    }
}
