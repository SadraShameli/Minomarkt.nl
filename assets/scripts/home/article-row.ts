import { MOTION_QUERY } from '~/scripts/utils';

import type { LayerStack } from './layers';

import { keepFocusInView } from './row-focus';
import { RowShift } from './row-shift';

enum ArticleRowSelector {
    Row = '[data-mino-articles]',
    Previous = '[data-mino-articles-previous]',
    Next = '[data-mino-articles-next]',
}

const EDGE = 4;

export class ArticleRow {
    public constructor(
        private readonly row: HTMLElement,
        private readonly previous: HTMLButtonElement,
        private readonly next: HTMLButtonElement,
        private readonly shift: RowShift | null,
    ) {
        previous.addEventListener('click', () => this.move(-1));
        next.addEventListener('click', () => this.move(1));
        const update = (): void => this.update();
        row.addEventListener('scroll', update, { passive: true });
        keepFocusInView(row);
        window.addEventListener('resize', update);
        update();
    }

    private move(direction: 1 | -1): void {
        this.shift?.pause();
        const [first, second] = Array.from(this.row.children);
        if (!first || !second) {
            return;
        }

        const width =
            second.getBoundingClientRect().left -
            first.getBoundingClientRect().left;
        const count = Math.max(1, Math.floor(this.row.clientWidth / width) - 1);
        this.row.scrollBy({
            behavior: window.matchMedia(MOTION_QUERY).matches
                ? 'smooth'
                : 'instant',
            left: direction * width * count,
        });
    }

    private update(): void {
        const { clientWidth, scrollLeft, scrollWidth } = this.row;
        this.previous.disabled = scrollLeft < EDGE;
        this.next.disabled = scrollLeft > scrollWidth - clientWidth - EDGE;
    }
}

export function initArticleRow(
    root: HTMLElement,
    layers: LayerStack | null,
): void {
    const row = root.querySelector<HTMLElement>(ArticleRowSelector.Row);
    const previous = root.querySelector<HTMLButtonElement>(
        ArticleRowSelector.Previous,
    );
    const next = root.querySelector<HTMLButtonElement>(ArticleRowSelector.Next);
    if (row && previous && next) {
        const layer = layers?.layerOf(row);
        const shift = layers && layer ? new RowShift(row, layers, layer) : null;
        new ArticleRow(row, previous, next, shift);
        shift?.start();
    }
}
