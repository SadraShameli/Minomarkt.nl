import type { Id } from '@minomarkt/shared/shapes/basics';

import type { trifoldSettings } from '~/content/designs/trifold';
import type { DesignValues } from '~/features/menu-designs/design-fields';
import {
    type Placement,
    unplacedCategories,
} from '~/features/menu-designs/kit/overflow/index';
import type { MenuIndex } from '~/features/menu-designs/menu/menu-index';
import { type MenuItem, sizesOf } from '~/features/menu-designs/menu/menu-item';
import { rowsOfList } from '~/features/menu-designs/menu/sections';

const COLUMN_UNITS = 60.5;
const FLAP_HEAD_UNITS = 6;
const CLOSING_UNITS = 6;
const BOX_UNITS = 2.5;
const SHORT_LIST_FROM = 8;
const ROWS = { lettersPerLine: 72, textLine: 0.85, title: 1.3 };

export type TrifoldValues = DesignValues<typeof trifoldSettings>;

type TrifoldLists = Pick<
    TrifoldValues,
    | 'trifold_flap_categories'
    | 'trifold_left_categories'
    | 'trifold_middle_categories'
    | 'trifold_middle_panel_products'
    | 'trifold_right_box_products'
    | 'trifold_right_categories'
>;

export interface InsideLayout extends Placement {
    readonly flap: readonly Id[];
    readonly left: readonly Id[];
    readonly middle: readonly Id[];
    readonly right: readonly Id[];
    readonly shortLists: readonly Id[];
}

interface FilledColumn {
    readonly categoryIds: Id[];
    used: number;
}

function isShortList(items: readonly MenuItem[]): boolean {
    return (
        items.length >= SHORT_LIST_FROM &&
        items.every(
            (item) =>
                item.description === '' &&
                item.labels.length === 0 &&
                sizesOf(item).length === 0,
        )
    );
}

export function insideLayout(
    menu: MenuIndex,
    lists: TrifoldLists,
): InsideLayout {
    const boxedDishes = new Set([
        ...lists.trifold_middle_panel_products,
        ...lists.trifold_right_box_products,
    ]);
    const placedCategories = new Set([
        ...lists.trifold_flap_categories,
        ...lists.trifold_left_categories,
        ...lists.trifold_middle_categories,
        ...lists.trifold_right_categories,
    ]);

    const fillColumn = (chosen: readonly Id[], used = 0): FilledColumn => {
        const column: FilledColumn = { categoryIds: [], used };
        for (const id of chosen) {
            const units = rowsOfList(menu.items([id]), ROWS);
            if (
                column.categoryIds.length > 0 &&
                column.used + units > COLUMN_UNITS
            ) {
                placedCategories.delete(id);
                continue;
            }
            column.categoryIds.push(id);
            column.used += units;
        }
        return column;
    };

    const flap = fillColumn(lists.trifold_flap_categories, FLAP_HEAD_UNITS);
    const left = fillColumn(lists.trifold_left_categories);
    const middle = fillColumn(lists.trifold_middle_categories, CLOSING_UNITS);
    const right = fillColumn(lists.trifold_right_categories, BOX_UNITS);
    const shortLists: Id[] = [];

    for (const { id } of unplacedCategories(menu, {
        boxedDishes,
        placedCategories,
    })) {
        const items = menu.items([id], boxedDishes);
        if (isShortList(items)) {
            shortLists.push(id);
            placedCategories.add(id);
            continue;
        }
        const units = rowsOfList(items, ROWS);
        const roomiest = [left, middle, right, flap].reduce((best, next) =>
            next.used < best.used ? next : best,
        );
        if (roomiest.used + units > COLUMN_UNITS) {
            continue;
        }
        roomiest.categoryIds.push(id);
        roomiest.used += units;
        placedCategories.add(id);
    }

    return {
        boxedDishes,
        flap: flap.categoryIds,
        left: left.categoryIds,
        middle: middle.categoryIds,
        placedCategories,
        right: right.categoryIds,
        shortLists,
    };
}
