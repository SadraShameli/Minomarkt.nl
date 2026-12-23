import {
    BAR_GAP,
    FIXED_BARS,
    Floor,
    floorOver,
    onLayoutMove,
    standingBars,
} from '~/scripts/card-pile';
import { emit } from '~/scripts/utils';

const SHEETS = '.mino-card-pile__edge';
const MAIN_ACTIONS =
    'main .mino-action:not(.mino-action--compact, .mino-action--link, .mino-action--soft)';
const REST_MS = 150;
const SHOWN = { visibilityProperty: true };

function overlaps(one: DOMRect, other: DOMRect): boolean {
    return (
        one.left < other.right + BAR_GAP &&
        one.right > other.left - BAR_GAP &&
        one.top < other.bottom + BAR_GAP &&
        one.bottom > other.top - BAR_GAP
    );
}

function restingBox(element: HTMLElement): DOMRect {
    let left = -window.scrollX;
    let top = -window.scrollY;
    let parent: Element | null = element;
    while (parent instanceof HTMLElement) {
        left += parent.offsetLeft;
        top += parent.offsetTop;
        parent = parent.offsetParent;
    }

    return new DOMRect(left, top, element.offsetWidth, element.offsetHeight);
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
        this.floor = new Floor(root, () => {
            this.fit();
            emit('mino:consent:moved', {});
        });
        this.stand(false);
        this.fit();
        onLayoutMove(() => this.plan(), signal);
    }

    public whenClear(run: () => void): void {
        this.waiting = run;
        this.look();
    }

    private plan(): void {
        this.frame ||= window.requestAnimationFrame(() => {
            this.frame = 0;
            this.stand(!this.waiting);
        });
        if (this.waiting) {
            window.clearTimeout(this.rest);
            this.rest = window.setTimeout(() => this.look(), REST_MS);
        }
    }

    private stand(glides: boolean): void {
        if (this.signal.aborted) {
            return;
        }
        const { left, right } = this.root.getBoundingClientRect();
        this.floor.stand(
            floorOver(standingBars({ left: left - BAR_GAP, right })),
            glides,
        );
    }

    private look(): void {
        if (!this.waiting || this.signal.aborted || this.coversAction()) {
            return;
        }
        const run = this.waiting;
        this.waiting = null;
        run();
    }

    private coversAction(): boolean {
        const sheets = [...this.root.querySelectorAll(SHEETS)].map((sheet) =>
            sheet.getBoundingClientRect(),
        );

        return [...document.querySelectorAll<HTMLElement>(MAIN_ACTIONS)]
            .filter(
                (action) =>
                    action.checkVisibility(SHOWN) &&
                    !action.closest(FIXED_BARS),
            )
            .flatMap((action) => [
                action.getBoundingClientRect(),
                restingBox(action),
            ])
            .some((box) => sheets.some((sheet) => overlaps(sheet, box)));
    }
}
