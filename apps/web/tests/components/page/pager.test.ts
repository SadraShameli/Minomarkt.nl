import { describe, expect, it } from 'vitest';

import { pagerItems, PagerRoom } from '~/components/page/pager-pages';

const GAP = '…';

function shown(
    current: number,
    total: number,
    hidden: PagerRoom,
): (number | string)[] {
    return pagerItems(current, total)
        .filter(({ room }) => room !== hidden)
        .map(({ page }) => page ?? GAP);
}

const onComputer = (current: number, total: number) =>
    shown(current, total, PagerRoom.Narrow);
const onPhone = (current: number, total: number) =>
    shown(current, total, PagerRoom.Wide);

describe('pagerItems', () => {
    it('shows one page as it is', () => {
        expect(onComputer(1, 1)).toEqual([1]);
        expect(onPhone(1, 1)).toEqual([1]);
    });

    it('has room for 7 pages on a computer', () => {
        expect(onComputer(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
        expect(onPhone(4, 7)).toEqual([1, GAP, 4, GAP, 7]);
    });

    it.each([
        [1, [1, 2, 3, 4, 5, GAP, 30], [1, 2, 3, GAP, 30]],
        [5, [1, GAP, 4, 5, 6, GAP, 30], [1, GAP, 5, GAP, 30]],
        [15, [1, GAP, 14, 15, 16, GAP, 30], [1, GAP, 15, GAP, 30]],
        [30, [1, GAP, 26, 27, 28, 29, 30], [1, GAP, 28, 29, 30]],
    ])('shows page %i of 30 between its neighbours', (page, wide, narrow) => {
        expect(onComputer(page, 30)).toEqual(wide);
        expect(onPhone(page, 30)).toEqual(narrow);
    });
});
