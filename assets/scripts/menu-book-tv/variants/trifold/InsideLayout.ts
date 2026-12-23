import type { MenuIndex, MenuItem } from '~/scripts/menu-book-tv/menu';
import type { CategoryPlacement } from '~/scripts/menu-book-tv/variants/LayoutConfig';

import { unplacedCategories } from '~/scripts/menu-book-tv/variants/kit';

import type { TrifoldConfig } from './TrifoldConfig';

import { TrifoldList } from './TrifoldField';

const COLUMN_UNITS = 60;
const CLOSING_UNITS = 5;
const HEADER_UNITS = 1.3;
const LINE_UNITS = 0.85;
const LINE_CHARACTERS = 85;
const SHORT_LIST_FROM = 8;
const SHORT_ITEM_UNITS = 0.35;

export interface InsideColumnPlan {
    readonly categoryIds: readonly number[];
    readonly shortLists: readonly number[];
}

interface FilledColumn extends InsideColumnPlan {
    readonly categoryIds: number[];
    readonly shortLists: number[];
    used: number;
}

export class InsideLayout implements CategoryPlacement {
    readonly boxedProducts: ReadonlySet<number>;

    readonly left: InsideColumnPlan;

    readonly middle: InsideColumnPlan;

    readonly placedCategories: ReadonlySet<number>;

    readonly right: InsideColumnPlan;

    constructor(menu: MenuIndex, config: TrifoldConfig) {
        const column = (field: TrifoldList, closing = 0): FilledColumn => {
            const categoryIds = [...config.list(field)];

            return {
                categoryIds,
                shortLists: [],
                used: categoryIds.reduce(
                    (total, id) => total + sectionUnits(menu.items([id])),
                    closing,
                ),
            };
        };
        const left = column(TrifoldList.LeftCategories, CLOSING_UNITS);
        const middle = column(TrifoldList.MiddleCategories);
        const right = column(TrifoldList.RightCategories);
        const placed = new Set(config.placedCategories);

        for (const { id } of unplacedCategories(menu, config)) {
            const items = menu.items([id], config.boxedProducts);
            const isShort = isShortList(items);
            const units = isShort
                ? HEADER_UNITS + items.length * SHORT_ITEM_UNITS
                : sectionUnits(items);
            const roomiest = [left, middle, right].reduce((best, next) =>
                next.used < best.used ? next : best,
            );
            if (roomiest.used + units <= COLUMN_UNITS) {
                (isShort ? roomiest.shortLists : roomiest.categoryIds).push(id);
                roomiest.used += units;
                placed.add(id);
            }
        }

        this.boxedProducts = config.boxedProducts;
        this.left = left;
        this.middle = middle;
        this.placedCategories = placed;
        this.right = right;
    }
}

function sectionUnits(items: readonly MenuItem[]): number {
    return items.reduce(
        (total, { description }) =>
            total +
            1 +
            Math.ceil(description.length / LINE_CHARACTERS) * LINE_UNITS,
        HEADER_UNITS,
    );
}

function isShortList(items: readonly MenuItem[]): boolean {
    return (
        items.length >= SHORT_LIST_FROM &&
        items.every(
            ({ description, labels, sizes }) =>
                description === '' && labels.length === 0 && sizes.length === 0,
        )
    );
}
