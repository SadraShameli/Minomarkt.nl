import { valueText } from '@minomarkt/emails/lib/report-value';
import {
    type ReportBlock,
    ReportBlockKind,
    type ReportView,
} from '@minomarkt/shared/shapes/report';

import { Format, printAnswer } from './print-table.ts';

function linesOf(block: ReportBlock): string[] {
    switch (block.kind) {
        case ReportBlockKind.Figures: {
            return block.figures.map(({ earlier, label, value }) =>
                [
                    `${label}: ${valueText(value)}`,
                    ...earlier.map(
                        (one) => `${one.label}: ${valueText(one.value)}`,
                    ),
                ].join(', '),
            );
        }
        case ReportBlockKind.Table: {
            const rows = block.rows.map((cells) =>
                Object.fromEntries(
                    block.columns.map((column, place) => [
                        column,
                        valueText(cells[place] ?? null),
                    ]),
                ),
            );
            return [printAnswer({ rows }, Format.Table)];
        }
        case ReportBlockKind.Bars: {
            return block.bars.map(
                ({ label, value }) => `${label}: ${valueText(value)}`,
            );
        }
        case ReportBlockKind.Text: {
            return [block.text];
        }
    }
}

export function reportLines({
    blocks,
    contents,
    dateName,
    title,
}: ReportView): string[] {
    return [
        title,
        dateName,
        contents,
        ...blocks.flatMap((block) => ['', block.title, ...linesOf(block)]),
    ];
}
