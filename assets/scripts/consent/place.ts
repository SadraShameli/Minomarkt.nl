import {
    BAR_GAP,
    FIXED_BARS,
    Floor,
    floorClearOf,
    onLayoutMove,
    restingBox,
    standingBars,
} from '~/scripts/card-pile';
import { emit } from '~/scripts/utils';

const SHEETS = '.mino-card-pile__edge';
const MAIN_ACTIONS =
    'main .mino-action:not(.mino-action--compact, .mino-action--link, .mino-action--soft)';
const PARTS = `${FIXED_BARS}, ${MAIN_ACTIONS}, .mino-consent`;
const REST_MS = 150;
const ENTERING =
    '[data-mino-first]:not([data-mino-entered="shown"]), [data-mino-entered="waiting"]';
const ASIDE_CLASS = 'mino-consent--aside';
const SHOWN = { visibilityProperty: true };

function overlaps(one: DOMRect, other: DOMRect): boolean {
    return (
        one.left < other.right + BAR_GAP &&
        one.right > other.left - BAR_GAP &&
        one.top < other.bottom + BAR_GAP &&
        one.bottom > other.top - BAR_GAP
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
        onLayoutMove(() => this.plan(), { parts: PARTS, signal });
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

    private setAside(isAside: boolean): void {
        if (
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

        return [...document.querySelectorAll<HTMLElement>(MAIN_ACTIONS)].filter(
            (action) =>
                action.checkVisibility(SHOWN) &&
                !action.closest(FIXED_BARS) &&
                boxesOf(action).some((box) =>
                    sheets.some((sheet) => overlaps(sheet, box)),
                ),
        );
    }
}
