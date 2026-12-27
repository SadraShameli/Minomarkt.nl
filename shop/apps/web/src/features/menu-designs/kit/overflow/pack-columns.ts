import type { Id } from '@minomarkt/shared/shapes/basics';

import {
    type MenuItem,
    sizeColumns,
} from '~/features/menu-designs/menu/menu-item';

const TITLE_ROWS = 1.5;
const SIZES_ROWS = 1;
const ITEM_ROWS = 1;
const SIZED_ITEM_ROWS = 1.7;
const DRINK_ROWS = 0.35;
const LEAST_AT_START = 3;
const LEAST_AT_END = 2;

export interface ExtraSection {
    readonly categoryId: Id;
    readonly isContinued: boolean;
    readonly isDrinks: boolean;
    readonly items: readonly MenuItem[];
    readonly title: string;
}

export type ExtraColumn = readonly ExtraSection[];

interface SectionRows {
    readonly head: number;
    readonly item: number;
}

function rowsOf({ items }: ExtraSection): SectionRows {
    return sizeColumns(items).length > 0
        ? { head: TITLE_ROWS + SIZES_ROWS, item: SIZED_ITEM_ROWS }
        : { head: TITLE_ROWS, item: ITEM_ROWS };
}

export function packColumns(
    sections: readonly ExtraSection[],
    rowsPerColumn: number,
): ExtraColumn[] {
    const columns: ExtraColumn[] = [];
    let column: ExtraSection[] = [];
    let used = 0;

    const closeColumn = (): void => {
        if (column.length > 0) {
            columns.push(column);
        }
        column = [];
        used = 0;
    };
    const makeRoom = (rows: number): void => {
        if (used + rows > rowsPerColumn) {
            closeColumn();
        }
    };
    const place = (section: ExtraSection, rows: number): void => {
        column.push(section);
        used += rows;
    };

    for (const section of sections) {
        if (section.isDrinks) {
            const rows = TITLE_ROWS + section.items.length * DRINK_ROWS;
            makeRoom(rows);
            place(section, rows);
            continue;
        }

        const { head, item } = rowsOf(section);
        let remaining = section.items;
        while (remaining.length > 0) {
            const whole = head + remaining.length * item;
            makeRoom(
                whole <= rowsPerColumn
                    ? whole
                    : head + Math.min(remaining.length, LEAST_AT_START) * item,
            );

            const room = Math.max(
                1,
                Math.floor((rowsPerColumn - used - head) / item),
            );
            const left = remaining.length - room;
            const count =
                left > 0 && left < LEAST_AT_END
                    ? Math.max(1, remaining.length - LEAST_AT_END)
                    : room;
            const items = remaining.slice(0, count);
            place(
                {
                    ...section,
                    isContinued: remaining.length < section.items.length,
                    items,
                },
                head + items.length * item,
            );
            remaining = remaining.slice(count);
            if (remaining.length > 0) {
                closeColumn();
            }
        }
    }
    closeColumn();
    return columns;
}
