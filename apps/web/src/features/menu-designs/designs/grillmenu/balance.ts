import {
    rowsOfList,
    type Section,
} from '~/features/menu-designs/menu/sections';

const ROWS = { lettersPerLine: 72, textLine: 0.85, title: 1.6 };

function totalRows(sections: readonly Section[]): number {
    return sections.reduce(
        (rows, { items }) => rows + rowsOfList(items, ROWS),
        0,
    );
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
