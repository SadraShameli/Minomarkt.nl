import {
    type ReportBlock,
    ReportBlockKind,
    type ReportView,
} from '@minomarkt/shared/shapes/report';

import { type ReportCell, valueText } from '../lib/report-value.ts';
import { bold, italic, type Line, type Section } from './markup.ts';

const BETWEEN = ' · ';
const NOTHING_FOUND = 'Hier is niets te tonen.';

type Block<Kind extends ReportBlockKind> = Extract<ReportBlock, { kind: Kind }>;
type Table = Block<typeof ReportBlockKind.Table>;
type Figure = Block<typeof ReportBlockKind.Figures>['figures'][number];

interface Row {
    readonly cells: readonly ReportCell[];
    readonly table: Table;
}

export interface ReportPage {
    readonly page: number;
    readonly sections: readonly Section[];
    readonly total: number;
}

function figureLine({ earlier, label, value }: Figure): Line {
    return [
        `${label}: `,
        bold(valueText(value)),
        ...earlier.map(
            (one) => `${BETWEEN}${one.label}: ${valueText(one.value)}`,
        ),
    ];
}

function rowLine({ cells, table: { columns } }: Row): Line {
    const [name = null, ...others] = cells;
    return [
        bold(valueText(name)),
        ...others.map(
            (cell, place) =>
                `${BETWEEN}${columns[place + 1] ?? ''}: ${valueText(cell)}`,
        ),
    ];
}

function linesOf(block: ReportBlock): readonly Line[] {
    switch (block.kind) {
        case ReportBlockKind.Figures: {
            return block.figures.map(figureLine);
        }
        case ReportBlockKind.Bars: {
            return block.bars.map(
                ({ label, value }) => `${label}: ${valueText(value)}`,
            );
        }
        case ReportBlockKind.Text: {
            return [block.text];
        }
        case ReportBlockKind.Table: {
            return block.rows.length === 0 ? [NOTHING_FOUND] : [];
        }
    }
}

function wholeSections(blocks: readonly ReportBlock[]): Section[] {
    return blocks.flatMap((block) => {
        const lines = linesOf(block);
        return lines.length === 0 ? [] : [{ heading: block.title, lines }];
    });
}

function rowsOf(blocks: readonly ReportBlock[]): Row[] {
    return blocks.flatMap((block) =>
        block.kind === ReportBlockKind.Table
            ? block.rows.map((cells) => ({ cells, table: block }))
            : [],
    );
}

export function reportSections(
    { blocks, contents, dateName }: ReportView,
    wanted: number,
    size: number,
): ReportPage {
    const rows = rowsOf(blocks);
    const total = Math.max(1, Math.ceil(rows.length / size));
    const page = Math.min(Math.max(1, wanted), total);
    const shown = Map.groupBy(
        rows.slice((page - 1) * size, page * size),
        ({ table }) => table,
    );
    return {
        page,
        sections: [
            { lines: [[italic(`${dateName}${BETWEEN}${contents}`)]] },
            ...(page === 1 ? wholeSections(blocks) : []),
            ...[...shown].map(([{ title }, own]) => ({
                heading: title,
                lines: own.map(rowLine),
            })),
        ],
        total,
    };
}
