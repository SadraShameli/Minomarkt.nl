export interface Room {
    above: number;
    below: number;
    left: number;
    right: number;
}

export interface Column {
    left: number;
    right: number;
}

export const FIXED_BARS = '.mino-order-bar, .mino-catalogue-bar';
export const HEADER_BAR = '.mino-header-bar__bar';
export const BAR_GAP = 12;

const STANDING = { visibilityProperty: true };

export function sharesColumn(
    { left, right }: Column,
    { height, left: from, right: to }: DOMRect,
): boolean {
    return height > 0 && from < right && to > left;
}

export function standingBars(column: Column): DOMRect[] {
    return [...document.querySelectorAll<HTMLElement>(FIXED_BARS)]
        .filter((bar) => bar.checkVisibility(STANDING))
        .map((bar) => {
            const { left, width } = bar.getBoundingClientRect();

            return new DOMRect(left, bar.offsetTop, width, bar.offsetHeight);
        })
        .filter((bar) => sharesColumn(column, bar));
}

export function floorOver(boxes: readonly DOMRect[]): number {
    return Math.max(
        0,
        ...boxes.map(({ top }) => window.innerHeight - top + BAR_GAP),
    );
}

export function roomAround(front: DOMRect, bars: string): Room {
    const room: Room = {
        above: front.top,
        below: window.innerHeight - front.bottom,
        left: front.left,
        right: document.documentElement.clientWidth - front.right,
    };
    for (const bar of document.querySelectorAll(bars)) {
        const box = bar.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) {
            continue;
        }
        const isInColumn = box.left < front.right && box.right > front.left;
        const isInRow = box.top < front.bottom && box.bottom > front.top;
        if (isInColumn && !isInRow) {
            if (box.bottom <= front.top) {
                room.above = Math.min(room.above, front.top - box.bottom);
            } else {
                room.below = Math.min(room.below, box.top - front.bottom);
            }
        } else if (isInRow && !isInColumn) {
            if (box.right <= front.left) {
                room.left = Math.min(room.left, front.left - box.right);
            } else {
                room.right = Math.min(room.right, box.left - front.right);
            }
        }
    }

    return room;
}
