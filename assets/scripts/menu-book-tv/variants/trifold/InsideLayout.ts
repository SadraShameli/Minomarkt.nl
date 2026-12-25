import type { MenuIndex, MenuItem } from '~/scripts/menu-book-tv/menu';
import type { CategoryPlacement } from '~/scripts/menu-book-tv/variants/LayoutConfig';

import { unplacedCategories } from '~/scripts/menu-book-tv/variants/kit';

import type { TrifoldConfig } from './TrifoldConfig';

import { TrifoldList } from './TrifoldField';

const COLUMN_UNITS = 60;
const FLAP_HEAD_UNITS = 3;
const CLOSING_UNITS = 4;
const HEADER_UNITS = 1.3;
const LINE_UNITS = 0.85;
const LINE_CHARACTERS = 72;
const SHORT_LIST_FROM = 8;

interface InsideColumnPlan {
    readonly categoryIds: readonly number[];
}

interface FilledColumn extends InsideColumnPlan {
    readonly categoryIds: number[];
    used: number;
}

export class InsideLayout implements CategoryPlacement {
    readonly boxedProducts: ReadonlySet<number>;

    readonly flap: InsideColumnPlan;

    readonly left: InsideColumnPlan;

    readonly middle: InsideColumnPlan;

    readonly placedCategories: ReadonlySet<number>;

    readonly right: InsideColumnPlan;

    readonly shortLists: readonly number[];

    constructor(menu: MenuIndex, config: TrifoldConfig) {
        const column = (field: TrifoldList, closing = 0): FilledColumn => {
            const categoryIds = [...config.list(field)];

            return {
                categoryIds,
                used: categoryIds.reduce(
                    (total, id) => total + sectionUnits(menu.items([id])),
                    closing,
                ),
            };
        };
        const flap = column(TrifoldList.FlapCategories, FLAP_HEAD_UNITS);
        const left = column(TrifoldList.LeftCategories);
        const middle = column(TrifoldList.MiddleCategories, CLOSING_UNITS);
        const right = column(TrifoldList.RightCategories);
        const placed = new Set(config.placedCategories);
        const shortLists: number[] = [];

        for (const { id } of unplacedCategories(menu, config)) {
            const items = menu.items([id], config.boxedProducts);
            if (isShortList(items)) {
                shortLists.push(id);
                placed.add(id);
                continue;
            }
            const units = sectionUnits(items);
            const roomiest = [left, middle, right, flap].reduce((best, next) =>
                next.used < best.used ? next : best,
            );
            if (roomiest.used + units <= COLUMN_UNITS) {
                roomiest.categoryIds.push(id);
                roomiest.used += units;
                placed.add(id);
            }
        }

        this.boxedProducts = config.boxedProducts;
        this.flap = flap;
        this.left = left;
        this.middle = middle;
        this.placedCategories = placed;
        this.right = right;
        this.shortLists = shortLists;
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
