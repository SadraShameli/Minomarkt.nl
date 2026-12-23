export interface Room {
    above: number;
    below: number;
    left: number;
    right: number;
}

export const FIXED_BARS = '.mino-order-bar, .mino-catalogue-bar';
export const HEADER_BAR = '.mino-header-bar__bar';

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
        const sharesColumn = box.left < front.right && box.right > front.left;
        const sharesRow = box.top < front.bottom && box.bottom > front.top;
        if (sharesColumn && !sharesRow) {
            if (box.bottom <= front.top) {
                room.above = Math.min(room.above, front.top - box.bottom);
            } else {
                room.below = Math.min(room.below, box.top - front.bottom);
            }
        } else if (sharesRow && !sharesColumn) {
            if (box.right <= front.left) {
                room.left = Math.min(room.left, front.left - box.right);
            } else {
                room.right = Math.min(room.right, box.left - front.right);
            }
        }
    }

    return room;
}
