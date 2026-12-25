import { MenuItem } from '~/scripts/menu-book-tv/menu';

import type { OverflowSection } from './OverflowSection';

const TITLE_UNITS = 1.5;
const SIZE_UNITS = 1;
const ITEM_UNITS = 1;
const SIZED_ITEM_UNITS = 1.7;
const COMPACT_ITEM_UNITS = 0.35;
const MIN_LEADING_ITEMS = 3;
const MIN_TRAILING_ITEMS = 2;

interface SectionMetrics {
    header: number;
    item: number;
}

function metrics(section: OverflowSection): SectionMetrics {
    const sized = MenuItem.sizeColumns(section.items).length > 0;
    return {
        header: TITLE_UNITS + (sized ? SIZE_UNITS : 0),
        item: sized ? SIZED_ITEM_UNITS : ITEM_UNITS,
    };
}

export function packColumns(
    sections: readonly OverflowSection[],
    columnUnits: number,
): OverflowSection[][] {
    const columns: OverflowSection[][] = [];
    let column: OverflowSection[] = [];
    let used = 0;

    const closeColumn = (): void => {
        if (column.length > 0) {
            columns.push(column);
        }
        column = [];
        used = 0;
    };

    for (const section of sections) {
        if (section.compact) {
            const units =
                TITLE_UNITS + section.items.length * COMPACT_ITEM_UNITS;
            if (column.length > 0 && used + units > columnUnits) {
                closeColumn();
            }
            column.push(section);
            used += units;
            continue;
        }

        const { header, item } = metrics(section);
        let remaining = section.items;

        while (remaining.length > 0) {
            const leading =
                Math.min(remaining.length, MIN_LEADING_ITEMS) * item;
            const whole = header + remaining.length * item;
            const least = whole <= columnUnits ? whole : header + leading;
            if (column.length > 0 && used + least > columnUnits) {
                closeColumn();
            }

            const room = Math.max(
                1,
                Math.floor((columnUnits - used - header) / item),
            );
            const left = remaining.length - room;
            const count =
                left > 0 && left < MIN_TRAILING_ITEMS
                    ? Math.max(1, remaining.length - MIN_TRAILING_ITEMS)
                    : room;
            const taken = remaining.slice(0, count);
            column.push({
                ...section,
                continued: remaining.length < section.items.length,
                items: taken,
            });
            used += header + taken.length * item;
            remaining = remaining.slice(count);

            if (remaining.length > 0) {
                closeColumn();
            }
        }
    }

    closeColumn();

    return columns;
}
