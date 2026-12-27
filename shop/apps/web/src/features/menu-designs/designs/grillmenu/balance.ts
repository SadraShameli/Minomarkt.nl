import type { Id } from '@minomarkt/shared/shapes/basics';

import type { MenuIndex } from '~/features/menu-designs/menu/menu-index';
import type { MenuItem } from '~/features/menu-designs/menu/menu-item';

const TITLE_ROWS = 1.6;
const TEXT_LINE_ROWS = 0.85;
const LETTERS_PER_LINE = 72;

export interface Section {
    readonly id: Id;
    readonly items: readonly MenuItem[];
    readonly name: string;
}

export function sectionsOf(
    menu: MenuIndex,
    categoryIds: readonly Id[],
): Section[] {
    return menu
        .categoriesById(categoryIds)
        .map(({ id, name }) => ({ id, items: menu.items([id]), name }))
        .filter(({ items }) => items.length > 0);
}

function rowsOf({ items }: Section): number {
    return items.reduce(
        (rows, { description }) =>
            rows +
            1 +
            Math.ceil(description.length / LETTERS_PER_LINE) * TEXT_LINE_ROWS,
        TITLE_ROWS,
    );
}

function totalRows(sections: readonly Section[]): number {
    return sections.reduce((rows, section) => rows + rowsOf(section), 0);
}

export function balanceColumns(
    sections: readonly Section[],
): [Section[], Section[]] {
    const splits = Array.from({ length: sections.length + 1 }, (_, place) => {
        const columns: [Section[], Section[]] = [
            sections.slice(0, place),
            sections.slice(place),
        ];
        return { columns, height: Math.max(...columns.map(totalRows)) };
    });
    return splits.reduce((best, split) =>
        split.height < best.height ? split : best,
    ).columns;
}
