export const PagerRoom = {
    Always: 'always',
    Narrow: 'narrow',
    Wide: 'wide',
} as const;

export type PagerRoom = (typeof PagerRoom)[keyof typeof PagerRoom];

export interface PagerItem {
    readonly page: number | null;
    readonly room: PagerRoom;
}

const WIDE_PLACES = 7;
const NARROW_PLACES = 5;
const EDGE_PLACES = 2;

function range(first: number, last: number): number[] {
    return Array.from(
        { length: last - first + 1 },
        (_, place) => first + place,
    );
}

function pagesIn(places: number, current: number, total: number): number[] {
    const run = places - EDGE_PLACES;
    if (total <= places) {
        return range(1, total);
    }
    if (current < run) {
        return [...range(1, run), total];
    }
    if (current > total - run + 1) {
        return [1, ...range(total - run + 1, total)];
    }
    const around = Math.floor((run - EDGE_PLACES) / 2);
    return [1, ...range(current - around, current + around), total];
}

function roomOf(isWide: boolean, isNarrow: boolean): PagerRoom | null {
    if (isWide && isNarrow) {
        return PagerRoom.Always;
    }
    if (isWide) {
        return PagerRoom.Wide;
    }
    return isNarrow ? PagerRoom.Narrow : null;
}

function hasGapBefore(pages: readonly number[], page: number): boolean {
    const place = pages.indexOf(page);
    return place > 0 && page - (pages[place - 1] ?? 0) > 1;
}

export function pagerItems(current: number, total: number): PagerItem[] {
    const wide = pagesIn(WIDE_PLACES, current, total);
    const narrow = pagesIn(NARROW_PLACES, current, total);

    return range(1, total).flatMap((page) => {
        const room = roomOf(wide.includes(page), narrow.includes(page));
        const gap = roomOf(
            hasGapBefore(wide, page),
            hasGapBefore(narrow, page),
        );
        return [
            ...(gap === null ? [] : [{ page: null, room: gap }]),
            ...(room === null ? [] : [{ page, room }]),
        ];
    });
}
