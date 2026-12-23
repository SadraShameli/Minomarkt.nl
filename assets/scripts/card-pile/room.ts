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

function restingTop(element: HTMLElement): number {
    let top = 0;
    for (
        let part: Element | null = element;
        part instanceof HTMLElement;
        part = part.offsetParent
    ) {
        top += part.offsetTop + (part === element ? 0 : part.clientTop);
    }
    for (
        let part: HTMLElement | null = element;
        part && getComputedStyle(part).position !== 'fixed';
        part = part.parentElement
    ) {
        top -= part.parentElement?.scrollTop ?? 0;
    }

    return top;
}

export function restingBox(element: HTMLElement): DOMRect {
    const { left, width } = element.getBoundingClientRect();

    return new DOMRect(left, restingTop(element), width, element.offsetHeight);
}

export function standingBars(column: Column): DOMRect[] {
    return [...document.querySelectorAll<HTMLElement>(FIXED_BARS)]
        .filter((bar) => bar.checkVisibility(STANDING))
        .map(restingBox)
        .filter((bar) => sharesColumn(column, bar));
}

export function floorClearOf(
    boxes: readonly DOMRect[],
    rest: number,
    height: number,
): number {
    const obstacles = boxes
        .filter(({ top }) => top > BAR_GAP)
        .map(({ bottom, top }) => ({
            from: window.innerHeight - bottom,
            to: window.innerHeight - top,
        }))
        .sort((one, other) => one.from - other.from);
    let floor = rest;
    for (const { from, to } of obstacles) {
        if (to > floor && from < floor + height) {
            floor = to + BAR_GAP;
        }
    }

    return floor;
}

export function roomAround(front: DOMRect, bars: string): Room {
    const room: Room = {
        above: front.top,
        below: window.innerHeight - front.bottom,
        left: front.left,
        right: document.documentElement.clientWidth - front.right,
    };
    for (const bar of document.querySelectorAll<HTMLElement>(bars)) {
        const box = restingBox(bar);
        if (
            box.width === 0 ||
            box.height === 0 ||
            !bar.checkVisibility(STANDING)
        ) {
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
