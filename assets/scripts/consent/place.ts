import {
    BAR_GAP,
    FIXED_BARS,
    Floor,
    floorClearOf,
    onLayoutMove,
    restingBox,
    standingBars,
} from '~/scripts/card-pile';
import { emit, isVisible, on } from '~/scripts/utils';

export const KEPT_CLEAR =
    'main :is(h1, h2), main .mino-action, main .mino-cart__continue, .mino-dishes__categories';

const SHEETS = '.mino-card-pile__edge';
const MAIN_ACTIONS =
    'main .mino-action:not(.mino-action--compact, .mino-action--link, .mino-action--soft), main .mino-cart__continue';
const PARTS = `${FIXED_BARS}, ${MAIN_ACTIONS}, .mino-consent`;
const REST_MS = 150;
const ENTERING =
    '[data-mino-first]:not([data-mino-entered="shown"]), [data-mino-entered="waiting"]';
const ASIDE_CLASS = 'mino-consent--aside';
const ORDER_CLASS = 'mino-consent--order';
const CHECKOUT = '[data-mino-cart-checkout]';
const FIELDS = 'main form.checkout :is(input, select, textarea)';
const FIELDS_PASSED = 0.25;
const BESIDE_QUERY = '(min-width: 62.5625em)';
const FADE_MS = 250;
const FAN_PATIENCE_MS = 3000;
const FAN = { across: 40, up: 62 } as const;

function overlaps(one: DOMRect, other: DOMRect, gap = BAR_GAP): boolean {
    return (
        one.left < other.right + gap &&
        one.right > other.left - gap &&
        one.top < other.bottom + gap &&
        one.bottom > other.top - gap
    );
}

function boxesOf(action: HTMLElement): DOMRect[] {
    const resting = restingBox(action);

    return action.closest(ENTERING)
        ? [resting]
        : [action.getBoundingClientRect(), resting];
}

function isInFirstView(action: HTMLElement): boolean {
    return restingBox(action).top + window.scrollY < window.innerHeight;
}

export class ConsentPlace {
    private readonly floor: Floor;

    private frame = 0;

    private rest = 0;

    private isTurning = false;

    private readonly startedAt = performance.now();

    private waiting: (() => void) | null = null;

    public constructor(
        private readonly root: HTMLElement,
        private readonly fit: () => void,
        private readonly signal: AbortSignal,
    ) {
        let isPlaced = false;
        this.floor = new Floor(root, () => {
            this.lookLater();
            if (!isPlaced) {
                return;
            }
            this.fit();
            emit('mino:consent:moved', {});
        });
        this.stand(false);
        isPlaced = true;
        this.fit();
        this.turnToOrder();
        onLayoutMove(() => this.plan(), { parts: PARTS, signal });
        on(
            'mino:cart:received',
            () =>
                window.requestAnimationFrame(() => {
                    this.turnToOrder();
                    this.plan();
                }),
            signal,
        );
    }

    public whenClear(run: () => void): void {
        this.waiting = run;
        this.look();
    }

    private plan(): void {
        this.frame ||= window.requestAnimationFrame(() => {
            this.frame = 0;
            this.stand(!this.waiting);
            if (!this.waiting && this.isOnMainAction()) {
                this.setAside(true);
            }
        });
        this.lookLater();
    }

    private lookLater(): void {
        window.clearTimeout(this.rest);
        this.rest = window.setTimeout(() => this.look(), REST_MS);
    }

    private stand(glides: boolean): void {
        if (this.signal.aborted) {
            return;
        }
        const { left, right } = this.root.getBoundingClientRect();
        this.floor.stand(
            floorClearOf(
                standingBars({ left: left - BAR_GAP, right }),
                this.floor.rest,
                this.root.offsetHeight,
            ),
            glides,
        );
    }

    private look(): void {
        if (this.signal.aborted) {
            return;
        }
        if (!this.waiting) {
            this.setAside(this.isOnMainAction());

            return;
        }
        if (this.coveredActions().length > 0) {
            return;
        }
        if (this.isFanBlocked()) {
            this.lookLater();

            return;
        }
        const run = this.waiting;
        this.waiting = null;
        run();
    }

    private isOnMainAction(): boolean {
        return (
            window.scrollY < window.innerHeight &&
            !this.root.contains(document.activeElement) &&
            this.coveredActions().some(isInFirstView)
        );
    }

    private isFanBlocked(): boolean {
        const canScroll =
            document.documentElement.scrollHeight > window.innerHeight;
        const isPatient = performance.now() - this.startedAt < FAN_PATIENCE_MS;
        if (!canScroll || !isPatient || window.scrollY > 0) {
            return false;
        }
        const { height, left, top, width } = this.root.getBoundingClientRect();
        const fan = new DOMRect(
            left - FAN.across,
            top - FAN.up,
            width + FAN.across,
            height + FAN.up,
        );

        return [...document.querySelectorAll<HTMLElement>(KEPT_CLEAR)].some(
            (part) =>
                isVisible(part) &&
                !part.closest(FIXED_BARS) &&
                overlaps(fan, restingBox(part), 0),
        );
    }

    private turnToOrder(): void {
        if (
            this.isTurning ||
            this.root.classList.contains(ORDER_CLASS) ||
            !document.querySelector(CHECKOUT)
        ) {
            return;
        }
        if (this.waiting || !window.matchMedia(BESIDE_QUERY).matches) {
            this.root.classList.add(ORDER_CLASS);

            return;
        }
        this.setAside(true);
        this.isTurning = true;
        window.setTimeout(() => {
            this.isTurning = false;
            this.root.classList.add(ORDER_CLASS);
            this.stand(false);
            this.fit();
            this.look();
        }, FADE_MS);
    }

    private setAside(isAside: boolean): void {
        if (
            this.isTurning ||
            this.signal.aborted ||
            isAside === this.root.classList.contains(ASIDE_CLASS)
        ) {
            return;
        }
        this.root.classList.toggle(ASIDE_CLASS, isAside);
        this.root.inert = isAside;
        emit('mino:consent:moved', {});
    }

    private coveredActions(): HTMLElement[] {
        const sheets = [...this.root.querySelectorAll(SHEETS)].map((sheet) =>
            sheet.getBoundingClientRect(),
        );

        const isAtFields = window.scrollY < window.innerHeight * FIELDS_PASSED;
        const parts = isAtFields ? `${MAIN_ACTIONS}, ${FIELDS}` : MAIN_ACTIONS;

        return [...document.querySelectorAll<HTMLElement>(parts)].filter(
            (action) =>
                isVisible(action) &&
                !action.closest(FIXED_BARS) &&
                boxesOf(action).some((box) =>
                    sheets.some((sheet) => overlaps(sheet, box)),
                ),
        );
    }
}
