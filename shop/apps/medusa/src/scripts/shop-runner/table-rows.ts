import type { ReportCell } from '@minomarkt/emails/lib/report-value';
import { toEuros } from '@minomarkt/money';
import {
    type ReportBlock,
    type ReportBlockKind,
    ReportValueKind,
} from '@minomarkt/shared/shapes/report';

import type { Row } from './define-command.ts';

type TableBlock = Extract<
    ReportBlock,
    { kind: typeof ReportBlockKind.Table }
>;

function valueOf(cell: ReportCell): Row[string] {
    if (cell === null) {
        return null;
    }
    return cell.kind === ReportValueKind.Cents
        ? toEuros(cell.value)
        : cell.value;
}

export function tableRows({ columns, rows }: TableBlock): Row[] {
    return rows.map((cells) =>
        Object.fromEntries(
            columns.map((column, place) => [
                column.toLowerCase(),
                valueOf(cells[place] ?? null),
            ]),
        ),
    );
}
