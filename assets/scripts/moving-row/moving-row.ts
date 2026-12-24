import { MOTION_QUERY, onWindowWhilePlaced } from '~/scripts/utils';

import { keepFocusInView } from './row-focus';
import { RowShift, ScrollingRow, type Span } from './row-shift';

enum MovingRowSelector {
    Row = '[data-mino-row]',
    Track = '[data-mino-row-track]',
    Previous = '[data-mino-step="previous"]',
    Next = '[data-mino-step="next"]',
}

const CARD_ROW = 'cards';

type SpanOf = (track: HTMLElement) => (() => Span) | null;

const EDGE = 4;

export function isCardRow(track: HTMLElement): boolean {
    return (
        track.closest<HTMLElement>(MovingRowSelector.Row)?.dataset.minoRow ===
        CARD_ROW
    );
}

class MovingRow {
    public constructor(
        private readonly track: HTMLElement,
        private readonly previous: HTMLButtonElement,
        private readonly next: HTMLButtonElement,
        private readonly shift: RowShift | null,
    ) {
        previous.addEventListener('click', () => this.move(-1));
        next.addEventListener('click', () => this.move(1));
        const update = (): void => this.update();
        track.addEventListener('scroll', update, { passive: true });
        keepFocusInView(track);
        onWindowWhilePlaced(track, ['resize'], update);
        update();
    }

    private move(direction: 1 | -1): void {
        this.shift?.pause();
        const [first, second] = Array.from(this.track.children);
        if (!first || !second) {
            return;
        }

        const width =
            second.getBoundingClientRect().left -
            first.getBoundingClientRect().left;
        const count = isCardRow(this.track)
            ? 1
            : Math.max(1, Math.floor(this.track.clientWidth / width) - 1);
        this.track.scrollBy({
            behavior: window.matchMedia(MOTION_QUERY).matches
                ? 'smooth'
                : 'instant',
            left: direction * width * count,
        });
    }

    private update(): void {
        const { clientWidth, scrollLeft, scrollWidth } = this.track;
        this.previous.disabled = scrollLeft < EDGE;
        this.next.disabled = scrollLeft > scrollWidth - clientWidth - EDGE;
        this.next.parentElement?.toggleAttribute(
            'hidden',
            scrollWidth - clientWidth < EDGE,
        );
    }
}

export function initMovingRows(root: HTMLElement, spanOf: SpanOf): void {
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
        if (track && previous && next) {
            const span = spanOf(track);
            const shift = span
                ? new RowShift(new ScrollingRow(track), span)
                : null;
            new MovingRow(track, previous, next, shift);
            shift?.start();
        }
    }
}
