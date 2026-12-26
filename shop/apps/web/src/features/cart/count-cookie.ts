import type { CartView } from '@minomarkt/shared/shapes/cart';

export const COUNT_COOKIE = 'mino_cart_count';

const SEPARATOR = '.';

export function countMark({
    count,
    mark,
}: Pick<CartView, 'count' | 'mark'>): string {
    return `${count}${SEPARATOR}${mark}`;
}

export function countIn(cookie: string | null): number {
    return Number.parseInt(cookie ?? '', 10) || 0;
}
