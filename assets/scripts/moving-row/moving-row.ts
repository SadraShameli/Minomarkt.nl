import { MOTION_QUERY, onWindowWhilePlaced } from '~/scripts/utils';

enum MovingRowSelector {
    Row = '[data-mino-row]',
    Track = '[data-mino-row-track]',
    Previous = '[data-mino-step="previous"]',
    Next = '[data-mino-step="next"]',
}

interface StepButtons {
    previous: HTMLButtonElement;
    next: HTMLButtonElement;
}

const EDGE = 4;
const QUIET = 160;

class MovingRow {
    private aim: number | null = null;

    private rest = 0;

    public constructor(
        private readonly track: HTMLElement,
        private readonly buttons: StepButtons | null,
    ) {
        track.addEventListener('focusin', ({ target }) => {
            if (target instanceof Element && target.matches(':focus-visible')) {
                this.showCardOf(target);
            }
        });
        if (!buttons) {
            return;
        }

        buttons.previous.addEventListener('click', () => this.step(-1));
        buttons.next.addEventListener('click', () => this.step(1));
        track.addEventListener(
            'scroll',
            () => {
                this.update(buttons);
                window.clearTimeout(this.rest);
                this.rest = window.setTimeout(() => {
                    this.aim = null;
                }, QUIET);
            },
            { passive: true },
        );
        onWindowWhilePlaced(track, ['resize'], () => this.update(buttons));
        this.update(buttons);
    }

    private get reach(): number {
        return this.track.scrollWidth - this.track.clientWidth;
    }

    private stops(): readonly number[] {
        const { reach } = this;
        const lefts = Array.from(
            this.track.children,
            (card) => card.getBoundingClientRect().left,
        );

        return lefts.map((left) => Math.min(reach, left - (lefts[0] ?? 0)));
    }

    private step(direction: 1 | -1): void {
        const from = this.aim ?? this.track.scrollLeft;
        const stops = this.stops();
        const stop =
            direction > 0
                ? stops.find((other) => other > from + EDGE)
                : stops.findLast((other) => other < from - EDGE);
        if (stop === undefined) {
            return;
        }

        this.aim = stop;
        this.track.scrollTo({
            behavior: window.matchMedia(MOTION_QUERY).matches
                ? 'smooth'
                : 'instant',
            left: stop,
        });
    }

    private showCardOf(target: Element): void {
        const index = Array.from(this.track.children).findIndex((card) =>
            card.contains(target),
        );
        const card = this.track.children[index]?.getBoundingClientRect();
        const row = this.track.getBoundingClientRect();
        if (card && (card.left < row.left || card.right > row.right)) {
            this.track.scrollTo({
                behavior: 'instant',
                left: this.stops()[index] ?? 0,
            });
        }
    }

    private update({ next, previous }: StepButtons): void {
        const { reach } = this;
        const { scrollLeft } = this.track;
        previous.disabled = scrollLeft < EDGE;
        next.disabled = scrollLeft > reach - EDGE;
        next.parentElement?.toggleAttribute('hidden', reach < EDGE);
    }
}

export function initMovingRows(root: HTMLElement): void {
    for (const row of root.querySelectorAll<HTMLElement>(
        MovingRowSelector.Row,
    )) {
        const track = row.querySelector<HTMLElement>(MovingRowSelector.Track);
        const previous = row.querySelector<HTMLButtonElement>(
            MovingRowSelector.Previous,
        );
        const next = row.querySelector<HTMLButtonElement>(
            MovingRowSelector.Next,
        );
        if (track) {
            new MovingRow(track, previous && next ? { next, previous } : null);
        }
    }
}
